'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  FIELD_TYPES, defaultField, sanitizeField, sanitizeFormInput, logicMatches,
  visibleFields, validateAnswers, spamScore, formAvailability,
  computeAnalytics, responsesToCsv, templates, publicFormView,
} = require('../src/core');
const { slugify, uniqueSlug, toCsv, csvCell, escapeHtml, isEmail, isUrl } = require('../src/util');
const { hashPassword, verifyPassword, hasRole } = require('../src/auth');

function formWith(fields, settings) {
  return { id: 'frm_1', slug: 'test', title: 'Test', fields, settings: settings || {}, status: 'published' };
}

test('field catalog has 15 types', () => assert.equal(FIELD_TYPES.length, 15));
test('defaultField gives choice options', () => {
  assert.deepEqual(defaultField('single_choice').options, ['Option 1', 'Option 2', 'Option 3']);
});
test('defaultField rating defaults to 5 stars', () => {
  assert.equal(defaultField('rating').validation.max, 5);
});
test('sanitizeField drops unknown type to short_text', () => {
  assert.equal(sanitizeField({ type: 'hacked', label: 'X' }).type, 'short_text');
});
test('sanitizeField caps options and filters empties', () => {
  const f = sanitizeField({ type: 'dropdown', label: 'Pick', options: ['A', '', 'B'] });
  assert.deepEqual(f.options, ['A', 'B']);
});
test('sanitizeField drops invalid regex pattern', () => {
  const f = sanitizeField({ type: 'short_text', label: 'X', validation: { pattern: '([' } });
  assert.equal(f.validation.pattern, undefined);
});
test('sanitizeField keeps valid pattern', () => {
  const f = sanitizeField({ type: 'short_text', label: 'X', validation: { pattern: '^[A-Z]' } });
  assert.equal(f.validation.pattern, '^[A-Z]');
});
test('display fields are never required', () => {
  assert.equal(sanitizeField({ type: 'section', label: 'S', required: true }).required, false);
});
test('sanitizeFormInput rejects bad theme and status', () => {
  const clean = sanitizeFormInput({ title: 'Hi', theme: 'nope', status: 'weird' });
  assert.equal(clean.theme, 'harbor');
  assert.equal(clean.status, 'draft');
});
test('sanitizeFormInput drops non-http redirect', () => {
  const clean = sanitizeFormInput({ title: 'Hi', settings: { redirectUrl: 'javascript:alert(1)' } });
  assert.equal(clean.settings.redirectUrl, '');
});
test('logic equals shows field only on match', () => {
  const logic = { action: 'show', fieldId: 'a', operator: 'equals', value: 'yes' };
  assert.equal(logicMatches(logic, { a: 'yes' }), true);
  assert.equal(logicMatches(logic, { a: 'no' }), false);
  assert.equal(logicMatches(logic, {}), false);
});
test('logic hide inverts match', () => {
  const logic = { action: 'hide', fieldId: 'a', operator: 'equals', value: 'yes' };
  assert.equal(logicMatches(logic, { a: 'yes' }), false);
  assert.equal(logicMatches(logic, { a: 'no' }), true);
});
test('logic contains and is_set', () => {
  assert.equal(logicMatches({ action: 'show', fieldId: 'a', operator: 'contains', value: 'pro' }, { a: 'Professional' }), true);
  assert.equal(logicMatches({ action: 'show', fieldId: 'a', operator: 'is_set', value: '' }, { a: 'x' }), true);
  assert.equal(logicMatches({ action: 'show', fieldId: 'a', operator: 'is_set', value: '' }, {}), false);
});
test('visibleFields filters by logic', () => {
  const a = defaultField('yes_no', 'Follow up?');
  const b = defaultField('email', 'Email');
  b.logic = { action: 'show', fieldId: a.id, operator: 'equals', value: 'yes' };
  const form = formWith([a, b]);
  assert.equal(visibleFields(form, { [a.id]: 'no' }).length, 1);
  assert.equal(visibleFields(form, { [a.id]: 'yes' }).length, 2);
});
test('validate required field', () => {
  const f = defaultField('short_text', 'Name'); f.required = true;
  const result = validateAnswers(formWith([f]), {});
  assert.equal(result.ok, false);
  assert.match(result.errors[f.id], /required/);
});
test('validate email format', () => {
  const f = defaultField('email', 'Email'); f.required = true;
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 'not-an-email' }).ok, false);
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 'a@b.com' }).ok, true);
});
test('validate choice membership', () => {
  const f = defaultField('single_choice', 'Pick'); f.required = true;
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 'Injected' }).ok, false);
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 'Option 1' }).ok, true);
});
test('validate multi choice filters unknown values', () => {
  const f = defaultField('multi_choice', 'Pick');
  const result = validateAnswers(formWith([f]), { [f.id]: ['Option 1', 'Evil'] });
  assert.deepEqual(result.clean[f.id], ['Option 1']);
});
test('validate number range', () => {
  const f = defaultField('number', 'Qty'); f.validation = { min: 1, max: 10 };
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 0 }).ok, false);
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 11 }).ok, false);
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 5 }).ok, true);
});
test('validate rating bounds', () => {
  const f = defaultField('rating', 'Rate');
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 6 }).ok, false);
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 4 }).ok, true);
});
test('validate text length and pattern', () => {
  const f = defaultField('short_text', 'Code'); f.validation = { minLength: 3, pattern: '^[A-Z]+$' };
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 'ab' }).ok, false);
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 'abc' }).ok, false);
  assert.equal(validateAnswers(formWith([f]), { [f.id]: 'ABC' }).ok, true);
});
test('validate url and phone', () => {
  const u = defaultField('url', 'Site');
  const p = defaultField('phone', 'Phone');
  assert.equal(validateAnswers(formWith([u]), { [u.id]: 'notaurl' }).ok, false);
  assert.equal(validateAnswers(formWith([u]), { [u.id]: 'https://example.com' }).ok, true);
  assert.equal(validateAnswers(formWith([p]), { [p.id]: 'call me' }).ok, false);
  assert.equal(validateAnswers(formWith([p]), { [p.id]: '+880 1712-345678' }).ok, true);
});
test('validate yes_no normalization', () => {
  const f = defaultField('yes_no', 'Ok?');
  assert.equal(validateAnswers(formWith([f]), { [f.id]: true }).clean[f.id], 'yes');
  assert.equal(validateAnswers(formWith([f]), { [f.id]: false }).clean[f.id], 'no');
});
test('hidden required field does not block submission', () => {
  const a = defaultField('yes_no', 'Follow up?');
  const b = defaultField('email', 'Email'); b.required = true;
  b.logic = { action: 'show', fieldId: a.id, operator: 'equals', value: 'yes' };
  const result = validateAnswers(formWith([a, b]), { [a.id]: 'no' });
  assert.equal(result.ok, true);
});
test('spam honeypot blocks', () => {
  assert.equal(spamScore({ honeypot: 'http://spam', answers: {} }).blocked, true);
});
test('spam too-fast blocks', () => {
  assert.equal(spamScore({ startedAt: Date.now() - 200, answers: {} }).blocked, true);
});
test('spam normal submission passes', () => {
  assert.equal(spamScore({ startedAt: Date.now() - 30000, answers: { a: 'Hello there' } }).blocked, false);
});
test('spam link flood scores but needs combination to block', () => {
  const result = spamScore({ answers: { a: 'https://a https://b https://c https://d' } });
  assert.ok(result.score >= 40);
});
test('availability respects status, close date and cap', () => {
  assert.equal(formAvailability(formWith([]), 0).open, true);
  assert.equal(formAvailability({ ...formWith([]), status: 'draft' }, 0).open, false);
  assert.equal(formAvailability(formWith([], { closeAt: '2020-01-01T00:00:00Z' }), 0).open, false);
  assert.equal(formAvailability(formWith([], { responseCap: 2 }), 2).open, false);
  assert.equal(formAvailability(formWith([], { responseCap: 2 }), 1).open, true);
});
test('analytics computes funnel and breakdown', () => {
  const choice = defaultField('single_choice', 'Ticket');
  const rating = defaultField('rating', 'Score');
  const form = formWith([choice, rating]);
  const responses = [
    { id: '1', submittedAt: new Date().toISOString(), answers: { [choice.id]: 'Option 1', [rating.id]: 5 } },
    { id: '2', submittedAt: new Date().toISOString(), answers: { [choice.id]: 'Option 1', [rating.id]: 3 } },
  ];
  const events = [
    { type: 'view', at: new Date().toISOString() }, { type: 'view', at: new Date().toISOString() },
    { type: 'view', at: new Date().toISOString() }, { type: 'view', at: new Date().toISOString() },
    { type: 'start', at: new Date().toISOString() }, { type: 'start', at: new Date().toISOString() },
  ];
  const a = computeAnalytics(form, responses, events);
  assert.equal(a.views, 4);
  assert.equal(a.completions, 2);
  assert.equal(a.conversionRate, 50);
  assert.equal(a.fieldBreakdown[0].choices[0].count, 2);
  assert.equal(a.fieldBreakdown[1].average, 4);
  assert.equal(a.daily.length, 14);
});
test('csv export escapes commas and quotes', () => {
  const f = defaultField('short_text', 'Name, "full"');
  const csv = responsesToCsv(formWith([f]), [
    { id: 'r1', submittedAt: '2026-01-01', email: '', starred: false, archived: false, answers: { [f.id]: 'Doe, "JD"' } },
  ]);
  assert.match(csv, /"Name, ""full"""/);
  assert.match(csv, /"Doe, ""JD"""/);
});
test('templates cover six use cases with fields', () => {
  const all = templates();
  assert.equal(all.length, 6);
  for (const tpl of all) assert.ok(tpl.fields.length >= 4, tpl.key);
});
test('survey template is multi-page', () => {
  const survey = templates().find((t) => t.key === 'survey');
  assert.ok(new Set(survey.fields.map((f) => f.page)).size >= 3);
});
test('publicFormView hides internal settings', () => {
  const view = publicFormView(formWith([], { responseCap: 5, thankYouMessage: 'Thanks' }));
  assert.equal(view.settings.responseCap, undefined);
  assert.equal(view.settings.thankYouMessage, 'Thanks');
});
test('slugify and uniqueSlug', () => {
  assert.equal(slugify('Event Registration 2026!'), 'event-registration-2026');
  assert.equal(slugify('!!!'), 'form');
  assert.equal(uniqueSlug('form', new Set(['form', 'form-2'])), 'form-3');
});
test('csvCell and toCsv', () => {
  assert.equal(csvCell(['a', 'b']), 'a; b');
  assert.equal(toCsv([['a', 'b']]), 'a,b\r\n');
});
test('escapeHtml neutralizes markup', () => {
  assert.equal(escapeHtml('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
});
test('isEmail and isUrl', () => {
  assert.equal(isEmail('a@b.co'), true);
  assert.equal(isEmail('a@b'), false);
  assert.equal(isUrl('https://example.com'), true);
  assert.equal(isUrl('javascript:alert(1)'), false);
});
test('password hashing round-trip', () => {
  const hash = hashPassword('correct horse battery');
  assert.equal(verifyPassword('correct horse battery', hash), true);
  assert.equal(verifyPassword('wrong', hash), false);
  assert.ok(!hash.includes('correct'));
});
test('role ranking', () => {
  assert.equal(hasRole({ role: 'owner' }, 'editor'), true);
  assert.equal(hasRole({ role: 'viewer' }, 'editor'), false);
  assert.equal(hasRole(null, 'viewer'), false);
});
