'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { id, nowIso, slugify, uniqueSlug } = require('./util');
const { hashPassword } = require('./auth');
const { templates, sanitizeFormInput } = require('./core');

function emptyDb() {
  return {
    version: 1,
    users: [], sessions: [], forms: [], responses: [], events: [],
    webhooks: [], deliveries: [], tokens: [], audit: [],
  };
}

class Store {
  constructor(file) {
    this.file = file || null;
    this.db = emptyDb();
    if (this.file && fs.existsSync(this.file)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
        this.db = Object.assign(emptyDb(), parsed);
      } catch {
        this.db = emptyDb();
      }
    }
  }
  save() {
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2));
    fs.renameSync(tmp, this.file);
  }
  audit(actor, action, detail) {
    this.db.audit.unshift({ id: id('aud_'), at: nowIso(), actor: actor || 'system', action, detail: detail || '' });
    this.db.audit = this.db.audit.slice(0, 500);
  }
  createForm(ownerId, input) {
    const clean = sanitizeFormInput(input || {});
    const taken = new Set(this.db.forms.map((f) => f.slug));
    const form = {
      id: id('frm_'),
      slug: uniqueSlug(slugify(clean.title), taken),
      ownerId,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      ...clean,
    };
    this.db.forms.unshift(form);
    return form;
  }
  formById(formId) { return this.db.forms.find((f) => f.id === formId) || null; }
  formBySlug(slug) { return this.db.forms.find((f) => f.slug === slug) || null; }
  responsesFor(formId) {
    return this.db.responses.filter((r) => r.formId === formId)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }
  eventsFor(formId) { return this.db.events.filter((e) => e.formId === formId); }
}

function seedDemo(store, options) {
  const opts = options || {};
  if (store.db.users.length && !opts.force) return null;
  if (opts.force) store.db = emptyDb();
  const owner = {
    id: id('usr_'), name: 'Demo Owner', email: 'demo@formharbor.local',
    passwordHash: hashPassword('demo1234'), role: 'owner', createdAt: nowIso(),
  };
  const editor = {
    id: id('usr_'), name: 'Demo Editor', email: 'editor@formharbor.local',
    passwordHash: hashPassword('demo1234'), role: 'editor', createdAt: nowIso(),
  };
  store.db.users.push(owner, editor);
  const byKey = Object.fromEntries(templates().map((t) => [t.key, t]));
  const registration = store.createForm(owner.id, {
    title: byKey.registration.title, description: 'Register for the spring community workshop. Seats are limited, so reserve early.',
    fields: byKey.registration.fields, theme: 'harbor', status: 'published',
    settings: { responseCap: 120, thankYouMessage: 'You are on the list. We will email your seat confirmation soon.', collectEmail: true },
  });
  const feedback = store.createForm(owner.id, {
    title: byKey.feedback.title, description: 'Two minutes, honest answers. It helps us plan the next session.',
    fields: byKey.feedback.fields, theme: 'plum', status: 'published',
    settings: { thankYouMessage: 'Thanks for the feedback.' },
  });
  const survey = store.createForm(owner.id, {
    title: byKey.survey.title, description: 'A short multi-page survey with conditional follow-up.',
    fields: byKey.survey.fields, theme: 'forest', status: 'draft',
    settings: { showProgress: true },
  });
  // Conditional logic demo: only ask for email when follow-up is yes.
  const yesField = survey.fields.find((f) => f.type === 'yes_no');
  const emailField = survey.fields.find((f) => f.type === 'email');
  if (yesField && emailField) {
    emailField.logic = { action: 'show', fieldId: yesField.id, operator: 'equals', value: 'yes' };
  }
  const names = ['Ayesha Rahman', 'Tanvir Hasan', 'Maria Gomez', 'Kenji Sato', 'Priya Nair', 'Lucas Meyer', 'Fatima Noor', 'Diego Alvarez', 'Mei Chen', 'Sara Lindqvist', 'Omar Farouk', 'Nina Petrova'];
  const tickets = ['Student', 'General', 'Member'];
  const now = Date.now();
  names.forEach((name, i) => {
    const at = new Date(now - (i % 9) * 86400000 - i * 3600000).toISOString();
    const fields = registration.fields;
    const answers = {};
    answers[fields[0].id] = name;
    answers[fields[1].id] = name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com';
    answers[fields[2].id] = '+8801' + String(700000000 + i * 137);
    answers[fields[3].id] = tickets[i % 3];
    answers[fields[4].id] = i % 2 ? ['Morning', 'Afternoon'] : ['Morning'];
    if (i % 3 === 0) answers[fields[5].id] = 'Vegetarian lunch, please.';
    store.db.responses.push({
      id: id('rsp_'), formId: registration.id, answers,
      email: answers[fields[1].id], submittedAt: at,
      starred: i === 0, archived: false, meta: { userAgent: 'seed', referrer: '' },
    });
    store.db.events.push({ id: id('evt_'), formId: registration.id, type: 'view', at });
    store.db.events.push({ id: id('evt_'), formId: registration.id, type: 'start', at });
    if (i % 2 === 0) store.db.events.push({ id: id('evt_'), formId: registration.id, type: 'view', at });
  });
  for (let i = 0; i < 8; i++) {
    const at = new Date(now - (i % 6) * 86400000 - i * 7200000).toISOString();
    const fields = feedback.fields;
    const answers = {};
    answers[fields[0].id] = 3 + (i % 3);
    answers[fields[1].id] = ['Yes', 'Yes', 'Maybe', 'Yes'][i % 4];
    answers[fields[2].id] = ['Clear examples', 'Friendly pace', 'Great handouts', 'Started on time'][i % 4];
    if (i % 2) answers[fields[3].id] = 'More practice exercises, please.';
    store.db.responses.push({
      id: id('rsp_'), formId: feedback.id, answers, email: '',
      submittedAt: at, starred: false, archived: i === 7, meta: { userAgent: 'seed', referrer: '' },
    });
    store.db.events.push({ id: id('evt_'), formId: feedback.id, type: 'view', at });
    store.db.events.push({ id: id('evt_'), formId: feedback.id, type: 'start', at });
  }
  store.audit(owner.email, 'seed', 'Demo workspace seeded');
  store.save();
  return { owner, forms: [registration, feedback, survey] };
}

module.exports = { Store, emptyDb, seedDemo };
