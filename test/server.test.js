'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createServer } = require('../src/server');
const { Store, seedDemo } = require('../src/store');

let server;
let base;
let cookie = '';
let formId;
let formSlug;
let nameFieldId;
let webhookHits = [];
let receiver;

async function req(method, path, body, headers) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', Cookie: cookie, ...(headers || {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie && setCookie.includes('fh_session=')) cookie = setCookie.split(';')[0];
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch { data = { text }; }
  return { status: res.status, data, text, headers: res.headers };
}

before(async () => {
  receiver = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => { webhookHits.push({ headers: req.headers, body }); res.writeHead(200); res.end('ok'); });
  });
  await new Promise((resolve) => receiver.listen(0, resolve));
  server = createServer({ store: new Store(null) });
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await new Promise((resolve) => receiver.close(resolve));
});

test('health endpoint', async () => {
  const { status, data } = await req('GET', '/api/health');
  assert.equal(status, 200);
  assert.equal(data.app, 'formharbor');
});
test('first registration becomes owner', async () => {
  const { status, data } = await req('POST', '/api/auth/register', { name: 'Owner', email: 'owner@example.com', password: 'password123' });
  assert.equal(status, 201);
  assert.equal(data.user.role, 'owner');
});
test('duplicate email rejected', async () => {
  const { status } = await req('POST', '/api/auth/register', { email: 'owner@example.com', password: 'password123' });
  assert.equal(status, 409);
});
test('short password rejected', async () => {
  const { status } = await req('POST', '/api/auth/register', { email: 'x@example.com', password: 'short' });
  assert.equal(status, 400);
});
test('me returns current user', async () => {
  const { data } = await req('GET', '/api/auth/me');
  assert.equal(data.user.email, 'owner@example.com');
});
test('create form with fields', async () => {
  const { status, data } = await req('POST', '/api/forms', {
    title: 'Workshop Registration',
    description: 'Sign up',
    status: 'published',
    fields: [
      { type: 'short_text', label: 'Full name', required: true },
      { type: 'single_choice', label: 'Ticket', options: ['Student', 'General'], required: true },
      { type: 'rating', label: 'Excitement' },
    ],
    settings: { collectEmail: true, onePerEmail: true, thankYouMessage: 'See you there.' },
  });
  assert.equal(status, 201);
  formId = data.form.id;
  formSlug = data.form.slug;
  nameFieldId = data.form.fields[0].id;
  assert.equal(formSlug, 'workshop-registration');
});
test('public form is readable and counts views', async () => {
  const { status, data } = await req('GET', `/api/public/forms/${formSlug}`);
  assert.equal(status, 200);
  assert.equal(data.availability.open, true);
  const list = await req('GET', '/api/forms');
  assert.equal(list.data.forms[0].viewCount, 1);
});
test('public submit succeeds end to end', async () => {
  const form = (await req('GET', `/api/forms/${formId}`)).data.form;
  const answers = {};
  answers[form.fields[0].id] = 'Ayesha Rahman';
  answers[form.fields[1].id] = 'Student';
  answers[form.fields[2].id] = 5;
  const { status, data } = await req('POST', `/api/public/forms/${formSlug}/submit`, {
    answers, email: 'ayesha@example.com', startedAt: Date.now() - 30000,
  });
  assert.equal(status, 201);
  assert.equal(data.thankYouMessage, 'See you there.');
});
test('one response per email enforced', async () => {
  const form = (await req('GET', `/api/forms/${formId}`)).data.form;
  const answers = { [form.fields[0].id]: 'Again', [form.fields[1].id]: 'General' };
  const { status } = await req('POST', `/api/public/forms/${formSlug}/submit`, {
    answers, email: 'ayesha@example.com', startedAt: Date.now() - 30000,
  });
  assert.equal(status, 409);
});
test('validation errors returned per field', async () => {
  const { status, data } = await req('POST', `/api/public/forms/${formSlug}/submit`, {
    answers: {}, email: 'bad', startedAt: Date.now() - 30000,
  });
  assert.equal(status, 422);
  assert.ok(data.fieldErrors[nameFieldId]);
  assert.ok(data.fieldErrors._email);
});
test('honeypot submission blocked', async () => {
  const { status } = await req('POST', `/api/public/forms/${formSlug}/submit`, {
    answers: {}, email: 'bot@example.com', website: 'http://spam.example', startedAt: Date.now() - 30000,
  });
  assert.equal(status, 400);
});
test('response inbox lists and searches', async () => {
  const all = await req('GET', `/api/forms/${formId}/responses`);
  assert.equal(all.data.responses.length, 1);
  const found = await req('GET', `/api/forms/${formId}/responses?q=ayesha`);
  assert.equal(found.data.responses.length, 1);
  const none = await req('GET', `/api/forms/${formId}/responses?q=zzzz`);
  assert.equal(none.data.responses.length, 0);
});
test('star and archive responses', async () => {
  const list = await req('GET', `/api/forms/${formId}/responses`);
  const id = list.data.responses[0].id;
  const patched = await req('PATCH', `/api/forms/${formId}/responses/${id}`, { starred: true });
  assert.equal(patched.data.response.starred, true);
  const starred = await req('GET', `/api/forms/${formId}/responses?filter=starred`);
  assert.equal(starred.data.responses.length, 1);
});
test('analytics endpoint', async () => {
  const { data } = await req('GET', `/api/forms/${formId}/analytics`);
  assert.equal(data.analytics.completions, 1);
  assert.ok(data.analytics.views >= 1);
});
test('csv and json export', async () => {
  const csv = await req('GET', `/api/forms/${formId}/export?format=csv`);
  assert.match(csv.text, /Ayesha Rahman/);
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  const json = await req('GET', `/api/forms/${formId}/export?format=json`);
  assert.equal(json.data.responses.length, 1);
});
test('webhook test ping delivers', async () => {
  const created = await req('POST', '/api/webhooks', {
    url: `http://127.0.0.1:${receiver.address().port}/hook`, formId,
  });
  assert.equal(created.status, 201);
  const tested = await req('POST', `/api/webhooks/${created.data.webhook.id}/test`, {});
  assert.equal(tested.data.delivery.status, 'delivered');
  assert.equal(webhookHits.length, 1);
  assert.equal(webhookHits[0].headers['x-formharbor-event'], 'webhook.test');
});
test('webhook fires on new submission', async () => {
  const form = (await req('GET', `/api/forms/${formId}`)).data.form;
  const answers = { [form.fields[0].id]: 'Second Person', [form.fields[1].id]: 'General' };
  const { status } = await req('POST', `/api/public/forms/${formSlug}/submit`, {
    answers, email: 'second@example.com', startedAt: Date.now() - 30000,
  });
  assert.equal(status, 201);
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(webhookHits.length, 2);
  assert.match(webhookHits[1].body, /response\.created/);
});
test('api token works against v1 API', async () => {
  const created = await req('POST', '/api/tokens', { name: 'test token' });
  assert.equal(created.status, 201);
  assert.ok(created.data.plainToken.startsWith('fh_'));
  const res = await fetch(`${base}/api/v1/forms`, { headers: { Authorization: `Bearer ${created.data.plainToken}` } });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.forms[0].slug, formSlug);
  const bad = await fetch(`${base}/api/v1/forms`, { headers: { Authorization: 'Bearer fh_wrong' } });
  assert.equal(bad.status, 401);
});
test('template creates a draft form', async () => {
  const { status, data } = await req('POST', '/api/forms/from-template', { key: 'feedback' });
  assert.equal(status, 201);
  assert.equal(data.form.status, 'draft');
  assert.ok(data.form.fields.length >= 4);
});
test('duplicate form', async () => {
  const { status, data } = await req('POST', `/api/forms/${formId}/duplicate`, {});
  assert.equal(status, 201);
  assert.match(data.form.title, /\(copy\)/);
  assert.equal(data.form.status, 'draft');
});
test('viewer cannot create forms', async () => {
  const created = await req('POST', '/api/users', { name: 'Viewer', email: 'viewer@example.com', password: 'password123', role: 'viewer' });
  assert.equal(created.status, 201);
  const login = await fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'viewer@example.com', password: 'password123' }),
  });
  const viewerCookie = login.headers.get('set-cookie').split(';')[0];
  const res = await fetch(`${base}/api/forms`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: viewerCookie },
    body: JSON.stringify({ title: 'Nope' }),
  });
  assert.equal(res.status, 403);
  const read = await fetch(`${base}/api/forms`, { headers: { Cookie: viewerCookie } });
  assert.equal(read.status, 200);
});
test('wrong password rejected', async () => {
  const res = await fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'owner@example.com', password: 'wrong-password' }),
  });
  assert.equal(res.status, 401);
});
test('backup and restore round-trip', async () => {
  const backup = await req('GET', '/api/backup');
  assert.equal(backup.data.app, 'formharbor');
  assert.ok(backup.data.db.forms.length >= 3);
  const restored = await req('POST', '/api/restore', backup.data);
  assert.equal(restored.status, 200);
  assert.equal(restored.data.forms, backup.data.db.forms.length);
});
test('audit log records actions', async () => {
  const { data } = await req('GET', '/api/audit');
  assert.ok(data.audit.some((e) => e.action === 'form.create'));
});
test('embed script endpoint', async () => {
  const res = await fetch(`${base}/embed/${formSlug}.js`);
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.match(text, /iframe/);
  assert.match(text, new RegExp(formSlug));
});
test('static index and assets served with relative paths', async () => {
  const res = await fetch(`${base}/`);
  const html = await res.text();
  assert.match(html, /FormHarbor/);
  assert.match(html, /href="styles\.css"/);
  assert.ok(!html.includes('href="/styles.css"'));
  for (const asset of ['styles.css', 'app.js', 'demo.js', 'manifest.json', 'icon.svg']) {
    const assetRes = await fetch(`${base}/${asset}`);
    assert.equal(assetRes.status, 200, asset);
  }
});
test('seedDemo creates a working workspace', () => {
  const store = new Store(null);
  const result = seedDemo(store);
  assert.equal(result.forms.length, 3);
  assert.ok(store.db.responses.length >= 20);
  assert.equal(seedDemo(store), null);
});
