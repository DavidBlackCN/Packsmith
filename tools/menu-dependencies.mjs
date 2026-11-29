import { printDependencyChanges } from './lib/command-output.mjs';
import { listCompatibleReleases } from './lib/dependency-catalog.mjs';
import { applyDirectDependencies, listLockedMods, prepareDirectDependencies } from './lib/direct-dependencies.mjs';
import { field } from './lib/terminal.mjs';

const platformNames = { modrinth: 'Modrinth', curseforge: 'CurseForge' };

function ruleText(rule) {
  return [rule.key, rule.side && '侧别 ' + rule.side, rule.update_strategy && '更新策略 ' + rule.update_strategy].filter(Boolean).join(' · ');
}

function details(project) {
  return { detail: '锁内侧别 ' + project.side + '  ·  ' + project.pakkuId, meta: [
    ...Object.entries(project.projects ?? {}).map(([p, id]) => p + '  ' + id + '  ' + (project.slugs[p] ?? '')),
    ...project.files.map(f => f.fileName + '  ·  ' + f.platform + '/' + f.fileId),
    ...project.rules.map(rule => 'pakku.json  ' + ruleText(rule)),
  ] };
}

async function pickPlatform(ui, lock, context, project) {
  const platforms = (lock.target === 'multiplatform' ? ['modrinth', 'curseforge'] : [lock.target])
    .filter(p => !project || project.projects?.[p]);
  if (!platforms.length) throw new Error('锁内 Mod 没有此 Target 发行平台的项目 ID');
  if (platforms.length === 1) return platforms[0];
  const index = await ui.choose('选择发布平台', platforms.map(p => platformNames[p]), { section: 'MOD SOURCE', context });
  return index === null ? null : platforms[index];
}

async function chooseRelease(ui, platform, input, lock, project, options) {
  const { id, name, releases } = await listCompatibleReleases(platform, input, lock, options);
  const current = project?.files.find(f => f.platform === platform);
  const available = releases.filter(r => String(r.versionId ?? r.fileId) !== current?.fileId);
  if (!available.length) throw new Error(name + (current ? ' 没有可选的其他兼容发布文件' : ' 没有兼容此 Target 的发布文件'));
  const chosen = await ui.choose('选择 ' + name + ' 的发布文件', available.map(r => r.version ?? r.displayName ?? r.fileName), {
    section: 'MOD RELEASE', context: platformNames[platform] + ' / ' + id + (current ? ' · 当前 ' + current.fileName : ''),
    descriptions: available.map(r => ({ detail: r.fileName, meta: [
      '发布 ID  ' + (r.versionId ?? r.fileId), [r.channel, r.date?.slice(0, 10)].filter(Boolean).join('  '),
      'Minecraft  ' + r.gameVersions.join('、'), '加载器  ' + r.loaders.join('、'),
    ] })),
  });
  return chosen === null ? null : available[chosen];
}

export async function menuDependencies(root, target, ui, ensurePakku, options = {}) {
  const { lock, lockHash, projects } = await listLockedMods(root, target);
  const context = 'Target ' + target.id + '  ·  ' + lock.target;
  const action = await ui.choose('管理 Mod 依赖', ['查看已锁定的 Mod', '添加 Mod', '更新指定 Mod', '移除 Mod'], {
    section: 'MOD DEPENDENCIES', context, descriptions: [
      '查看或筛选锁中的 ' + projects.length + ' 个 Mod。', '按平台项目 ID 或 slug 选择一个或多个发布文件。',
      '为已经锁定的项目选定一个兼容版本。', '可多选；仍被其他项目需要的 Mod 会在预览时指出。',
    ],
  });
  if (action === null) return;
  let project;
  const operations = [];
  if (action !== 1) {
    if (!projects.length) { ui.status('info', '当前锁文件中没有 Mod。'); return; }
    const view = { section: 'LOCKED MODS', context, descriptions: projects.map(details) };
    const labels = projects.map(p => p.name);
    if (action === 3) {
      const selected = await ui.chooseMany('选择要移除的 Mod', labels, view);
      if (!selected?.length) return;
      operations.push(...selected.map(i => ({ action: 'remove', from: projects[i].pakkuId })));
    } else {
      const index = await ui.choose(action === 0 ? '查看锁内 Mod' : '选择要更新的 Mod', labels, view);
      if (index === null) return;
      project = projects[index];
      if (action === 0) {
        ui.write(field(project.name) + '  ·  ' + field(project.pakkuId));
        for (const text of details(project).meta) ui.write('  ' + field(text));
        return;
      }
    }
  }
  if (action === 1 || action === 2) {
    const platform = await pickPlatform(ui, lock, context, project);
    if (!platform) return;
    const input = project ? String(project.projects[platform]) :
      await ui.ask('输入项目 ID、slug 或主页链接；多个项目用空格或逗号分隔', { section: 'ADD MODS', context: platformNames[platform] });
    if (!input) return;
    for (const id of new Set(input.split(/[\s,，]+/u).filter(Boolean))) {
      ui.status('progress', '正在查询 ' + platformNames[platform] + ' 的兼容发布文件…');
      const release = await chooseRelease(ui, platform, id, lock, project, options);
      if (!release) return;
      operations.push({ action: project ? 'update' : 'add', platform, release, ...(project ? { from: project.pakkuId } : {}) });
    }
  }
  if (!operations.length || !await ensurePakku()) return;
  ui.status('progress', '正在工程副本中解析依赖并比较锁文件…');
  const preview = await prepareDirectDependencies(root, target, operations, { ...options, expectedLockHash: lockHash });
  try {
    printDependencyChanges(preview.changes, ui.write);
    if (!preview.changes.length) { ui.status('info', '锁文件已包含所选发布。'); return; }
    const direct = preview.changes.filter(c => c.direct).length;
    if (!await ui.confirm('写入这次 Mod 依赖变更？', {
      section: 'CONFIRM MOD CHANGES', context, facts: [
        ['写入文件', target.path + '/pakku-lock.json'], ['直接变更', direct], ['连带变更', preview.changes.length - direct],
        ['完整差异', preview.diffPath], ['新锁 SHA-256', preview.after],
        ...preview.keptRules.map(({ name, removed, rule }) =>
          [name + ' 的配置', ruleText(rule) + (removed ? '（保留供重新添加时使用）' : '（保留）')]),
      ], yesLabel: '是，写入锁文件', noLabel: '否，返回',
    })) return;
    await applyDirectDependencies(root, target, preview);
    ui.status('ok', 'Mod 依赖已写入 ' + field(target.path) + '/pakku-lock.json。');
  } finally {
    await preview.dispose();
  }
}
