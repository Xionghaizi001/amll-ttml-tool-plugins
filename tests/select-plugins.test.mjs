import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectPlugins } from '../scripts/select-plugins.mjs';

const names = ['ruby', 'time-shift'];
test('release and manual builds select one existing plugin', () => {
  assert.deepEqual(selectPlugins(names, { tag: 'time-shift/v1.1.2' }), ['time-shift']);
  assert.deepEqual(selectPlugins(names, { plugin: 'ruby' }), ['ruby']);
  for (const tag of ['v1.0.0', '../v1.0.0', 'missing/v1.0.0', 'ruby/v1/extra']) {
    assert.throws(() => selectPlugins(names, { tag }));
  }
  assert.throws(() => selectPlugins(names, { plugin: '../ruby' }));
});
test('plugin changes select their directories and root documents select none', () => {
  assert.deepEqual(selectPlugins(names, { paths: ['plugins/ruby/src/plugin.ts'] }), ['ruby']);
  assert.deepEqual(selectPlugins(names, { paths: ['README.md', 'plugins/time-shift/package.json'] }), ['time-shift']);
  assert.deepEqual(selectPlugins(names, { paths: ['plugins/ruby-other/package.json'] }), []);
  assert.deepEqual(selectPlugins(names, { paths: ['plugins/deleted/package.json'] }), []);
  assert.deepEqual(selectPlugins(names, { paths: [] }), []);
  assert.deepEqual(selectPlugins(names, { paths: ['.github/workflows/plugins.yml', 'vendor/README.md'] }), []);
  assert.deepEqual(selectPlugins(names), names);
});
test('shared tarball changes select only their consumers', () => {
  const lockfiles = {
    ruby: 'specifier: file:../../vendor/toolkit-1.0.0.tgz',
    'time-shift': "'toolkit@file:../../vendor/toolkit-2.0.0.tgz':",
  };
  const readLockfile = name => lockfiles[name];
  const tarball = 'vendor/toolkit-2.0.0.tgz';
  assert.deepEqual(selectPlugins(names, { paths: [tarball], readLockfile }), ['time-shift']);
  assert.deepEqual(selectPlugins(names, {
    paths: [tarball, 'plugins/ruby/package.json'], readLockfile,
  }), names);
});
