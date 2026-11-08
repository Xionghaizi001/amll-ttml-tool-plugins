import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectPlugins } from './select-plugins.mjs';

const names = ['ruby', 'time-shift'];
test('release and manual builds select one existing plugin', () => {
  assert.deepEqual(selectPlugins(names, { tag: 'time-shift/v1.1.2' }), ['time-shift']);
  assert.deepEqual(selectPlugins(names, { plugin: 'ruby' }), ['ruby']);
  for (const tag of ['v1.0.0', '../v1.0.0', 'missing/v1.0.0', 'ruby/v1/extra']) {
    assert.throws(() => selectPlugins(names, { tag }));
  }
  assert.throws(() => selectPlugins(names, { plugin: '../ruby' }));
});
test('changes select affected plugins; shared changes select all', () => {
  assert.deepEqual(selectPlugins(names, { paths: ['plugins/ruby/src/plugin.ts'] }), ['ruby']);
  assert.deepEqual(selectPlugins(names, { paths: ['plugins/ruby-other/package.json'] }), []);
  assert.deepEqual(selectPlugins(names, { paths: ['plugins/deleted/package.json'] }), []);
  assert.deepEqual(selectPlugins(names, { paths: [] }), []);
  assert.deepEqual(selectPlugins(names, { paths: ['.github/workflows/plugins.yml'] }), names);
  assert.deepEqual(selectPlugins(names), names);
});
