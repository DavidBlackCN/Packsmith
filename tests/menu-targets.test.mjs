import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { initializeTarget } from '../tools/lib/target-init.mjs';
import { runMenu } from '../tools/menu.mjs';

async function fixture(t) {
  const temp = await fs.mkdtempDisposable(path.join(os.tmpdir(), 'Packsmith menu targets '));
  t.after(() => temp.remove());
  const root = await fs.realpath(temp.path);
  const first = { id: 'first', path: 'packs/first', artifacts: ['modrinth'] };
  await fs.mkdir(path.join(root, first.path), { recursive: true });
  await fs.writeFile(path.join(root, 'workspace.json'), JSON.stringify({ targets: [first] }));
  return root;
}

function menu(steps, overrides) {
  return {
    choose(title, labels, { home } = {}) {
      if (home) assert.equal(labels[4], '管理 Target');
      const step = steps.shift();
      assert.equal(title, step[0]);
      if (step[1] === null) return null;
      const index = labels.indexOf(step[1]);
      assert.notEqual(index, -1, step[1]);
      return index;
    },
    error: message => assert.fail(message),
    status() {},
    ...overrides,
  };
}

test('从单 Target 菜单新建、取消后重试；确认后立即使用原样版本的新工程', async t => {
  const root = await fixture(t);
  const steps = [];
  const create = [['Packsmith', '管理 Target'], ['管理 Target', '从零新建 Target'], ['选择 Mod Loader', 'NeoForge']];
  steps.push(...create, ...create, ['Packsmith', '检查与构建'], ['检查与构建 · winter', null], ['Packsmith', null]);
  const mc = ' 1.21-Custom+nightly ', version = '  Unknown+BUILD v42  ';
  let confirmed = 0;
  await runMenu(root, menu(steps, {
    ask(title, opts) {
      if (title === 'Target ID') return 'winter';
      assert.equal(opts.preserveWhitespace, true);
      return title === 'Minecraft 版本' ? mc : version;
    },
    chooseMany(_, names, { initiallyChecked }) {
      assert.deepEqual(initiallyChecked.map(i => names[i]), ['Modrinth (.mrpack)', '服务器包 (.zip)']);
      return [names.indexOf('CurseForge (.zip)')];
    },
    async confirm(_, { facts }) {
      const selected = Object.fromEntries(facts);
      assert.equal(selected.新建目录, 'packs/winter');
      assert.equal(selected.Minecraft, mc);
      assert.equal(selected.NeoForge, version);
      assert.equal(selected.构建产物, 'CurseForge (.zip)');
      await assert.rejects(fs.access(path.join(root, 'packs/winter')), { code: 'ENOENT' });
      return ++confirmed === 2;
    },
  }));
  assert.deepEqual(steps, []);
  const lock = JSON.parse(await fs.readFile(path.join(root, 'packs/winter/pakku-lock.json')));
  assert.deepEqual(lock.mc_versions, [mc]);
  assert.deepEqual(lock.loaders, { neoforge: version });
  assert.equal(lock.target, 'curseforge');
});

test('登记已有工程采用可用目录名和锁平台；移除后保留工程，最后一个 Target 无法移除', async t => {
  const root = await fixture(t);
  const project = 'packs/group/old-pack';
  const directory = path.join(root, project);
  await fs.mkdir(directory, { recursive: true });
  await initializeTarget(directory, { name: 'Existing', version: '2.0', mc: '1.21.1', loader: 'fabric',
    loaderVersion: '0.16.14', platform: 'curseforge' });
  const selectRemove = [['Packsmith', '管理 Target'], ['管理 Target', '从工作区移除 Target']];
  const steps = [['Packsmith', '管理 Target'], ['管理 Target', '登记已有工程'], ['选择已有 Pakku 工程', project],
    ['Packsmith', '检查与构建'], ['检查与构建 · old-pack', null], ...selectRemove,
    ['选择要移除登记的 Target', 'old-pack（当前）'], ...selectRemove, ['Packsmith', '检查与构建'],
    ['检查与构建 · first', null], ['Packsmith', null]];
  const states = [];
  const before = await fs.readFile(path.join(directory, 'pakku-lock.json'));
  await runMenu(root, menu(steps, {
    chooseMany(_, labels, { initiallyChecked }) {
      assert.deepEqual(labels, ['CurseForge (.zip)', '服务器包 (.zip)']);
      return initiallyChecked;
    },
    confirm(_, { section, facts }) {
      const attrs = Object.fromEntries(facts);
      if (section === 'REGISTER TARGET') {
        assert.equal(attrs['Target ID'], 'old-pack');
        assert.equal(attrs.Fabric, '0.16.14');
      } else {
        assert.equal(attrs.保留目录, project);
      }
      return true;
    },
    status: (_, message) => states.push(message),
  }));
  assert.deepEqual(steps, []);
  assert.ok(states.some(line => line.includes('至少需要一个 Target')));
  const { targets } = JSON.parse(await fs.readFile(path.join(root, 'workspace.json')));
  assert.deepEqual(targets.map(t => t.id), ['first']);
  assert.deepEqual(await fs.readFile(path.join(directory, 'pakku-lock.json')), before);
});
