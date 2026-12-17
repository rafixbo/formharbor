'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('demo engine ships and index uses relative asset paths', () => {
  const pub = path.join(__dirname, '..', 'public');
  const html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
  for (const asset of ['styles.css', 'demo.js', 'app.js', 'manifest.json', 'icon.svg']) {
    assert.ok(html.includes(asset), asset);
    assert.ok(!html.includes('"/' + asset + '"'), 'absolute path for ' + asset);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(pub, 'manifest.json'), 'utf8'));
  assert.equal(manifest.icons.length, 3);
  for (const icon of manifest.icons) assert.ok(fs.existsSync(path.join(pub, icon.src)), icon.src);
});
test('app auto-detects demo mode on github.io', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
  assert.match(app, /github\.io/);
  assert.match(app, /FormHarborDemo/);
});
