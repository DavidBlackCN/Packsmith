import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { directoryDiff, prepareConfigSelection } from './lib/apply.mjs';
import { maxTextSize } from './lib/intake-scan.mjs';
import { sha256 } from './lib/pakku.mjs';
import { isConfigTextPath, readReviewText } from './lib/review-text.mjs';
import { readReviewEvidence } from './lib/review.mjs';
import { field, multiline } from './lib/terminal.mjs';
import { safePath } from './lib/workspace.mjs';

const sides = { common: '公共', client: '客户端', server: '服务端' };
const folders = { common: 'overrides', client: 'client-overrides', server: 'server-overrides' };
const states = { mixed: '各侧内容不同', same: '相同', different: '有改动', unmapped: '新增' };

function destinations(target, item, text) {
  const rows = new Map();
  function add(projectPath, side, before) {
    const row = rows.get(projectPath) ?? { projectPath, sides: [], before };
    row.sides.push(side);
    rows.set(projectPath, row);
  }
  for (const mapping of text.mappings) add(mapping.projectPath, mapping.side, mapping.text);
  if (!rows.size) {
    for (const { projectPath, side } of item.comparison.recommendations) {
      if (Object.hasOwn(sides, side) && projectPath === target.path + '/' + item.path) add(projectPath, side);
    }
  }
  if (!rows.size) {
    for (const [side, folder] of Object.entries(folders)) add(target.path + '/.pakku/' + folder + '/' + item.path, side);
  }
  return [...rows.values()];
}

// Compare only the two verified texts. The complete Target is staged once, after selection.
async function configDiff(destination, before, after) {
  const temp = await fs.mkdtempDisposable(path.join(await fs.realpath(os.tmpdir()), 'packsmith-config-diff-'));
  try {
    for (const [folder, text] of [['before', before], ['after', after]]) {
      const dir = path.join(temp.path, folder);
      await fs.mkdir(dir);
      if (text === undefined) continue;
      const file = await safePath(dir, destination);
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, text);
    }
    return await directoryDiff(temp.path);
  } finally {
    await temp.remove();
  }
}

export async function configPreviewFromMenu(root, target, review, ui) {
  const evidence = await readReviewEvidence(root, target);
  if (evidence.review.scanId !== review.scanId || evidence.review.reviewedAt !== review.reviewedAt) {
    throw new Error('审查已更换，请重新打开配置对照');
  }
  const items = evidence.review.items.filter(item => item.kind === 'config');
  const sizes = new Map(evidence.manifest.items.map(item => [item.path, item.size]));
  const configs = items.filter(item => isConfigTextPath(item.path) && sizes.get(item.path) <= maxTextSize);
  if (items.length !== configs.length) ui.write('可查看 256 KiB 以内的文本配置，其余 ' + (items.length - configs.length) + ' 项见 review.json。');
  if (!configs.length) { ui.write('本次审查没有可逐文件对照的文本配置。'); return; }
  const selected = new Map();
  for (;;) {
    const choices = configs.map(item => field(item.path));
    const descriptions = configs.map(item => ({ detail: states[item.comparison.status] ?? field(item.comparison.status),
      meta: [...selected.values()].filter(pick => pick.path === item.path).map(pick => '已选  ' + field(target.path + '/' + pick.destination)) }));
    if (selected.size) {
      choices.unshift('预览已选的 ' + selected.size + ' 个配置位置');
      descriptions.unshift({ detail: '生成本次完整差异，核对后再决定是否写入。' });
    }
    const cursor = await ui.choose('查看配置差异', choices, { section: 'CONFIG DIFF', descriptions,
      context: 'Target ' + field(target.id) + ' · 已选 ' + selected.size + ' 个位置' });
    if (cursor === null) return;
    if (selected.size && cursor === 0) {
      const progress = '正在为选中的 ' + selected.size + ' 个配置位置生成预览…';
      if (ui.status) ui.status('progress', progress);
      else ui.write(progress);
      return prepareConfigSelection(root, target, sha256(evidence.reviewBytes), [...selected.values()]);
    }
    const item = configs[cursor - (selected.size ? 1 : 0)];
    let text;
    try { text = await readReviewText(root, target, item.path, evidence); }
    catch (error) { (ui.error ?? ui.write)(field(error.message)); continue; }
    const routes = destinations(target, item, text);
    const sideLabel = row => row.sides.map(side => sides[side]).join('、');
    let route = routes[0];
    if (routes.length > 1) {
      const index = await ui.choose('选择要对照的分发位置', routes.map(row => sideLabel(row) + '  ' + field(row.projectPath)), {
        section: 'CONFIG DESTINATION', context: field(item.path),
        descriptions: routes.map(row => row.before === undefined ? '此处尚无该文件。' :
          row.before === text.instance.text ? '与实例一致。' : '此处与实例内容不同。'),
      });
      if (index === null) continue;
      route = routes[index];
    }
    const destination = route.projectPath.slice(target.path.length + 1);
    ui.write('实例  ' + field(item.path) + '\n' + sideLabel(route) + '  ' + field(route.projectPath));
    const diff = await configDiff(destination, route.before, text.instance.text);
    if (!diff) { ui.write('这个分发位置与实例内容相同。'); continue; }
    ui.write(multiline(diff).replace(/\n$/, ''));
    const previous = selected.get(destination);
    const remove = previous?.path === item.path;
    const facts = [['实例文件', item.path], ['分发侧别', sideLabel(route)], ['写入位置', route.projectPath]];
    if (previous && !remove) facts.push(['将替换已选来源', previous.path]);
    const keep = await ui.confirm(remove ? '从本次选择中移除这份配置？' : '将这份实例配置整文件加入本次选择？', {
      section: 'CONFIG SELECTION', facts,
      warning: remove ? undefined : '若只需要部分改动，请返回按功能提案选择，在提案中合并所需内容。',
    });
    if (keep) {
      if (remove) selected.delete(destination);
      else selected.set(destination, { path: item.path, destination, side: route.sides[0] });
    }
  }
}
