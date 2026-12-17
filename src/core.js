'use strict';
const { id, slugify, isEmail, isUrl, clampNumber, dayKey, lastDays, toCsv } = require('./util');

const FIELD_TYPES = [
  'short_text', 'long_text', 'email', 'phone', 'number', 'single_choice',
  'multi_choice', 'dropdown', 'rating', 'date', 'yes_no', 'url',
  'file_name', 'section', 'statement',
];
const CHOICE_TYPES = ['single_choice', 'multi_choice', 'dropdown'];
const DISPLAY_TYPES = ['section', 'statement'];
const ROLES = ['owner', 'editor', 'viewer'];

const THEMES = [
  { key: 'harbor', name: 'Harbor Teal', accent: '#0e7490', accentDark: '#22d3ee', font: 'system' },
  { key: 'plum', name: 'Plum', accent: '#7c3aed', accentDark: '#a78bfa', font: 'system' },
  { key: 'rose', name: 'Rose', accent: '#be123c', accentDark: '#fb7185', font: 'serif' },
  { key: 'forest', name: 'Forest', accent: '#15803d', accentDark: '#4ade80', font: 'system' },
  { key: 'amber', name: 'Amber', accent: '#b45309', accentDark: '#fbbf24', font: 'rounded' },
  { key: 'slate', name: 'Slate', accent: '#334155', accentDark: '#94a3b8', font: 'mono' },
];

function defaultField(type, label) {
  const field = {
    id: id('fld_'),
    type: FIELD_TYPES.includes(type) ? type : 'short_text',
    label: label || defaultLabel(type),
    help: '',
    required: false,
    placeholder: '',
    options: CHOICE_TYPES.includes(type) ? ['Option 1', 'Option 2', 'Option 3'] : [],
    validation: {},
    logic: null,
    page: 1,
  };
  if (type === 'rating') field.validation = { max: 5 };
  if (type === 'statement') field.help = 'Read this note, then continue.';
  return field;
}
function defaultLabel(type) {
  const labels = {
    short_text: 'Short answer', long_text: 'Long answer', email: 'Email address',
    phone: 'Phone number', number: 'Number', single_choice: 'Choose one',
    multi_choice: 'Choose all that apply', dropdown: 'Select an option',
    rating: 'How would you rate this?', date: 'Pick a date', yes_no: 'Yes or no?',
    url: 'Link (URL)', file_name: 'File name or reference', section: 'New section',
    statement: 'Please read',
  };
  return labels[type] || 'Question';
}

function sanitizeField(input) {
  const type = FIELD_TYPES.includes(input && input.type) ? input.type : 'short_text';
  const v = (input && input.validation) || {};
  const validation = {};
  if (v.min !== undefined && v.min !== '' && Number.isFinite(Number(v.min))) validation.min = Number(v.min);
  if (v.max !== undefined && v.max !== '' && Number.isFinite(Number(v.max))) validation.max = Number(v.max);
  if (v.minLength !== undefined && v.minLength !== '' && Number.isFinite(Number(v.minLength))) validation.minLength = Math.max(0, Math.floor(Number(v.minLength)));
  if (v.maxLength !== undefined && v.maxLength !== '' && Number.isFinite(Number(v.maxLength))) validation.maxLength = Math.max(1, Math.floor(Number(v.maxLength)));
  if (typeof v.pattern === 'string' && v.pattern) {
    try { new RegExp(v.pattern); validation.pattern = v.pattern.slice(0, 200); } catch { /* drop invalid pattern */ }
  }
  let logic = null;
  const rawLogic = input && input.logic;
  if (rawLogic && rawLogic.fieldId && ['equals', 'not_equals', 'contains', 'is_set'].includes(rawLogic.operator)) {
    logic = {
      action: rawLogic.action === 'hide' ? 'hide' : 'show',
      fieldId: String(rawLogic.fieldId),
      operator: rawLogic.operator,
      value: String(rawLogic.value ?? '').slice(0, 200),
    };
  }
  return {
    id: typeof input.id === 'string' && input.id ? input.id : id('fld_'),
    type,
    label: String(input.label || defaultLabel(type)).slice(0, 300),
    help: String(input.help || '').slice(0, 1000),
    required: Boolean(input.required) && !DISPLAY_TYPES.includes(type),
    placeholder: String(input.placeholder || '').slice(0, 200),
    options: CHOICE_TYPES.includes(type)
      ? (Array.isArray(input.options) ? input.options : []).map((o) => String(o).slice(0, 200)).filter(Boolean).slice(0, 50)
      : [],
    validation,
    logic,
    page: Math.max(1, Math.floor(clampNumber(input.page, 1, 20, 1))),
  };
}

function sanitizeFormInput(input, existing) {
  const base = existing || {};
  const settingsIn = (input && input.settings) || {};
  const settingsBase = base.settings || {};
  const themeKey = THEMES.some((t) => t.key === (input.theme || base.theme)) ? (input.theme || base.theme) : 'harbor';
  return {
    title: String(input.title ?? base.title ?? 'Untitled form').slice(0, 200) || 'Untitled form',
    description: String(input.description ?? base.description ?? '').slice(0, 2000),
    fields: Array.isArray(input.fields) ? input.fields.slice(0, 200).map(sanitizeField) : (base.fields || []),
    theme: themeKey,
    status: ['draft', 'published', 'closed'].includes(input.status) ? input.status : (base.status || 'draft'),
    settings: {
      closeAt: settingsIn.closeAt !== undefined ? (settingsIn.closeAt || null) : (settingsBase.closeAt || null),
      responseCap: settingsIn.responseCap !== undefined
        ? (settingsIn.responseCap ? Math.max(1, Math.floor(Number(settingsIn.responseCap))) : null)
        : (settingsBase.responseCap || null),
      thankYouMessage: String(settingsIn.thankYouMessage ?? settingsBase.thankYouMessage ?? 'Thank you. Your response has been recorded.').slice(0, 1000),
      redirectUrl: settingsIn.redirectUrl !== undefined
        ? (settingsIn.redirectUrl && isUrl(settingsIn.redirectUrl) ? settingsIn.redirectUrl : '')
        : (settingsBase.redirectUrl || ''),
      onePerEmail: settingsIn.onePerEmail !== undefined ? Boolean(settingsIn.onePerEmail) : Boolean(settingsBase.onePerEmail),
      showProgress: settingsIn.showProgress !== undefined ? Boolean(settingsIn.showProgress) : settingsBase.showProgress !== false,
      collectEmail: settingsIn.collectEmail !== undefined ? Boolean(settingsIn.collectEmail) : Boolean(settingsBase.collectEmail),
    },
  };
}

function logicMatches(logic, answers) {
  if (!logic) return true;
  const raw = answers ? answers[logic.fieldId] : undefined;
  const value = Array.isArray(raw) ? raw.join(', ') : String(raw ?? '');
  let matched;
  switch (logic.operator) {
    case 'equals': matched = value.trim().toLowerCase() === String(logic.value).trim().toLowerCase(); break;
    case 'not_equals': matched = value.trim().toLowerCase() !== String(logic.value).trim().toLowerCase(); break;
    case 'contains': matched = value.toLowerCase().includes(String(logic.value).toLowerCase()); break;
    case 'is_set': matched = value.trim().length > 0; break;
    default: matched = true;
  }
  return logic.action === 'hide' ? !matched : matched;
}
function visibleFields(form, answers) {
  return (form.fields || []).filter((field) => logicMatches(field.logic, answers || {}));
}

function validateAnswers(form, answers) {
  const errors = {};
  const clean = {};
  for (const field of visibleFields(form, answers)) {
    if (DISPLAY_TYPES.includes(field.type)) continue;
    let value = answers ? answers[field.id] : undefined;
    if (field.type === 'multi_choice') {
      value = Array.isArray(value) ? value.map(String) : (value ? [String(value)] : []);
      value = value.filter((v) => field.options.includes(v));
    } else if (field.type === 'yes_no') {
      value = value === true || value === 'yes' ? 'yes' : value === false || value === 'no' ? 'no' : '';
    } else if (field.type === 'rating' || field.type === 'number') {
      value = value === '' || value === undefined || value === null ? '' : Number(value);
    } else {
      value = String(value ?? '').trim();
    }
    const empty = value === '' || (Array.isArray(value) && value.length === 0);
    if (empty) {
      if (field.required) errors[field.id] = 'This field is required.';
      continue;
    }
    const v = field.validation || {};
    if (field.type === 'email' && !isEmail(value)) errors[field.id] = 'Enter a valid email address.';
    else if (field.type === 'url' && !isUrl(value)) errors[field.id] = 'Enter a valid http(s) URL.';
    else if (field.type === 'phone' && !/^[+()\-.\s\d]{6,20}$/.test(value)) errors[field.id] = 'Enter a valid phone number.';
    else if (field.type === 'date' && Number.isNaN(Date.parse(value))) errors[field.id] = 'Enter a valid date.';
    else if ((field.type === 'number' || field.type === 'rating') && !Number.isFinite(value)) errors[field.id] = 'Enter a number.';
    else if (field.type === 'rating' && (value < 1 || value > (v.max || 5))) errors[field.id] = `Pick a rating between 1 and ${v.max || 5}.`;
    else if (CHOICE_TYPES.includes(field.type) && field.type !== 'multi_choice' && !field.options.includes(value)) errors[field.id] = 'Pick one of the listed options.';
    if (!errors[field.id] && typeof value === 'number') {
      if (v.min !== undefined && value < v.min) errors[field.id] = `Must be at least ${v.min}.`;
      if (v.max !== undefined && value > v.max && field.type !== 'rating') errors[field.id] = `Must be at most ${v.max}.`;
    }
    if (!errors[field.id] && typeof value === 'string') {
      if (v.minLength !== undefined && value.length < v.minLength) errors[field.id] = `Use at least ${v.minLength} characters.`;
      if (v.maxLength !== undefined && value.length > v.maxLength) errors[field.id] = `Use at most ${v.maxLength} characters.`;
      if (v.pattern && !(new RegExp(v.pattern)).test(value)) errors[field.id] = 'This does not match the expected format.';
    }
    if (!errors[field.id]) clean[field.id] = value;
  }
  return { ok: Object.keys(errors).length === 0, errors, clean };
}

function spamScore({ honeypot, startedAt, now, answers }) {
  let score = 0;
  const reasons = [];
  if (honeypot) { score += 100; reasons.push('honeypot'); }
  if (startedAt) {
    const elapsed = (now || Date.now()) - Number(startedAt);
    if (elapsed >= 0 && elapsed < 1500) { score += 60; reasons.push('too-fast'); }
  }
  const text = Object.values(answers || {}).flat().join(' ');
  const links = (text.match(/https?:\/\//gi) || []).length;
  if (links >= 4) { score += 40; reasons.push('link-flood'); }
  if (/(.)\1{14,}/.test(text)) { score += 25; reasons.push('repeated-chars'); }
  return { score, reasons, blocked: score >= 60 };
}

function formAvailability(form, responseCount, now) {
  if (!form || form.status !== 'published') return { open: false, reason: 'This form is not published.' };
  const settings = form.settings || {};
  if (settings.closeAt && new Date(settings.closeAt).getTime() < (now || Date.now())) {
    return { open: false, reason: 'This form closed on ' + new Date(settings.closeAt).toISOString().slice(0, 10) + '.' };
  }
  if (settings.responseCap && responseCount >= settings.responseCap) {
    return { open: false, reason: 'This form has reached its response limit.' };
  }
  return { open: true, reason: '' };
}

function computeAnalytics(form, responses, events) {
  const views = events.filter((e) => e.type === 'view').length;
  const starts = events.filter((e) => e.type === 'start').length;
  const completions = responses.length;
  const days = lastDays(14);
  const daily = days.map((day) => ({
    day,
    views: events.filter((e) => e.type === 'view' && dayKey(e.at) === day).length,
    responses: responses.filter((r) => dayKey(r.submittedAt) === day).length,
  }));
  const fieldBreakdown = (form.fields || [])
    .filter((f) => !DISPLAY_TYPES.includes(f.type))
    .map((field) => {
      const values = responses.map((r) => r.answers[field.id]).filter((v) => v !== undefined && v !== '' && !(Array.isArray(v) && !v.length));
      const entry = { fieldId: field.id, label: field.label, type: field.type, answered: values.length };
      if (CHOICE_TYPES.includes(field.type) || field.type === 'yes_no') {
        const counts = {};
        for (const value of values) {
          for (const item of Array.isArray(value) ? value : [value]) counts[item] = (counts[item] || 0) + 1;
        }
        entry.choices = Object.entries(counts).map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
      }
      if (field.type === 'rating' || field.type === 'number') {
        const nums = values.map(Number).filter(Number.isFinite);
        entry.average = nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100 : null;
        entry.min = nums.length ? Math.min(...nums) : null;
        entry.max = nums.length ? Math.max(...nums) : null;
      }
      return entry;
    });
  return {
    views, starts, completions,
    conversionRate: views ? Math.round((completions / views) * 1000) / 10 : 0,
    startRate: views ? Math.round((starts / views) * 1000) / 10 : 0,
    completionRate: starts ? Math.round((completions / starts) * 1000) / 10 : 0,
    daily, fieldBreakdown,
  };
}

function responsesToCsv(form, responses) {
  const fields = (form.fields || []).filter((f) => !DISPLAY_TYPES.includes(f.type));
  const header = ['Response ID', 'Submitted at', 'Email', 'Starred', 'Archived', ...fields.map((f) => f.label)];
  const rows = responses.map((r) => [
    r.id, r.submittedAt, r.email || '', r.starred ? 'yes' : 'no', r.archived ? 'yes' : 'no',
    ...fields.map((f) => r.answers[f.id] ?? ''),
  ]);
  return toCsv([header, ...rows]);
}

function templates() {
  const make = (key, name, description, title, fields) => ({ key, name, description, title, fields });
  const f = (type, label, extra) => Object.assign(defaultField(type, label), extra || {});
  return [
    make('registration', 'Event registration', 'Sign-ups for a workshop, class, club or event with capacity-friendly fields.', 'Event registration', [
      f('short_text', 'Full name', { required: true }),
      f('email', 'Email address', { required: true }),
      f('phone', 'Phone number'),
      f('single_choice', 'Ticket type', { options: ['Student', 'General', 'Member'], required: true }),
      f('multi_choice', 'Sessions you will attend', { options: ['Morning', 'Afternoon', 'Evening'] }),
      f('long_text', 'Anything we should know?'),
    ]),
    make('feedback', 'Customer feedback', 'Ratings plus open comments for a product, class or service.', 'Tell us how we did', [
      f('rating', 'Overall, how was your experience?', { required: true }),
      f('single_choice', 'Would you recommend us?', { options: ['Yes', 'Maybe', 'No'], required: true }),
      f('long_text', 'What worked well?'),
      f('long_text', 'What should we improve?'),
      f('email', 'Email (optional, if you want a reply)'),
    ]),
    make('application', 'Job / volunteer application', 'Structured applications with role choice and background questions.', 'Application form', [
      f('section', 'About you'),
      f('short_text', 'Full name', { required: true }),
      f('email', 'Email address', { required: true }),
      f('phone', 'Phone number', { required: true }),
      f('dropdown', 'Role you are applying for', { options: ['Volunteer', 'Intern', 'Coordinator', 'Mentor'], required: true }),
      f('number', 'Years of experience', { validation: { min: 0, max: 60 } }),
      f('url', 'Portfolio or profile link'),
      f('long_text', 'Why do you want this role?', { required: true, validation: { minLength: 40 } }),
    ]),
    make('survey', 'Research survey', 'Multi-page survey with demographics, scale questions and consent.', 'Community survey', [
      f('statement', 'About this survey', { help: 'This survey takes about three minutes. Answers are stored only on the organizer server.' }),
      f('single_choice', 'Age group', { options: ['Under 18', '18-24', '25-34', '35-49', '50+'], required: true, page: 1 }),
      f('single_choice', 'How often do you use the service?', { options: ['Daily', 'Weekly', 'Monthly', 'Rarely'], required: true, page: 2 }),
      f('rating', 'How satisfied are you overall?', { required: true, page: 2 }),
      f('long_text', 'One change that would help you most', { page: 2 }),
      f('yes_no', 'May we contact you about follow-up research?', { page: 3 }),
      f('email', 'Email for follow-up', { page: 3 }),
    ]),
    make('contact', 'Contact form', 'A simple website contact form with topic routing.', 'Contact us', [
      f('short_text', 'Your name', { required: true }),
      f('email', 'Email address', { required: true }),
      f('dropdown', 'Topic', { options: ['General question', 'Support', 'Partnership', 'Press'], required: true }),
      f('long_text', 'Message', { required: true, validation: { minLength: 10, maxLength: 4000 } }),
    ]),
    make('order', 'Order / booking request', 'Collect orders or booking requests without a payment gateway.', 'Order request', [
      f('short_text', 'Name', { required: true }),
      f('phone', 'Phone number', { required: true }),
      f('multi_choice', 'Items', { options: ['Item A', 'Item B', 'Item C'], required: true }),
      f('number', 'Quantity', { required: true, validation: { min: 1, max: 100 } }),
      f('date', 'Preferred date'),
      f('long_text', 'Delivery notes'),
    ]),
  ];
}

function publicFormView(form) {
  return {
    id: form.id, slug: form.slug, title: form.title, description: form.description,
    fields: form.fields, theme: form.theme,
    settings: {
      thankYouMessage: form.settings.thankYouMessage,
      redirectUrl: form.settings.redirectUrl,
      showProgress: form.settings.showProgress,
      collectEmail: form.settings.collectEmail,
      onePerEmail: form.settings.onePerEmail,
    },
  };
}

module.exports = {
  FIELD_TYPES, CHOICE_TYPES, DISPLAY_TYPES, ROLES, THEMES,
  defaultField, defaultLabel, sanitizeField, sanitizeFormInput,
  logicMatches, visibleFields, validateAnswers, spamScore,
  formAvailability, computeAnalytics, responsesToCsv, templates,
  publicFormView, slugify,
};
