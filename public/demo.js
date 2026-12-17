'use strict';
/* FormHarbor demo engine: a complete in-browser workspace used on the
   GitHub Pages demo (and whenever the API is unreachable). Data lives in
   localStorage on the visitor's device only. The self-hosted server is
   the source of truth for real deployments. */
(function () {
  var KEY = 'formharbor-demo-v1';
  function uid(p) { return (p || '') + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }
  function slugify(t) {
    return String(t || 'form').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'form';
  }
  var CHOICE = ['single_choice', 'multi_choice', 'dropdown'];
  var DISPLAY = ['section', 'statement'];
  function field(type, label, extra) {
    var f = {
      id: uid('fld_'), type: type, label: label || 'Question', help: '', required: false,
      placeholder: '', options: CHOICE.indexOf(type) >= 0 ? ['Option 1', 'Option 2', 'Option 3'] : [],
      validation: type === 'rating' ? { max: 5 } : {}, logic: null, page: 1,
    };
    return Object.assign(f, extra || {});
  }
  function templates() {
    return [
      { key: 'registration', name: 'Event registration', description: 'Sign-ups for a workshop, class, club or event.', title: 'Event registration', fields: [
        field('short_text', 'Full name', { required: true }), field('email', 'Email address', { required: true }),
        field('phone', 'Phone number'), field('single_choice', 'Ticket type', { options: ['Student', 'General', 'Member'], required: true }),
        field('multi_choice', 'Sessions you will attend', { options: ['Morning', 'Afternoon', 'Evening'] }),
        field('long_text', 'Anything we should know?')] },
      { key: 'feedback', name: 'Customer feedback', description: 'Ratings plus open comments for a product, class or service.', title: 'Tell us how we did', fields: [
        field('rating', 'Overall, how was your experience?', { required: true }),
        field('single_choice', 'Would you recommend us?', { options: ['Yes', 'Maybe', 'No'], required: true }),
        field('long_text', 'What worked well?'), field('long_text', 'What should we improve?'),
        field('email', 'Email (optional, if you want a reply)')] },
      { key: 'application', name: 'Job / volunteer application', description: 'Structured applications with role choice and background questions.', title: 'Application form', fields: [
        field('section', 'About you'), field('short_text', 'Full name', { required: true }),
        field('email', 'Email address', { required: true }), field('phone', 'Phone number', { required: true }),
        field('dropdown', 'Role you are applying for', { options: ['Volunteer', 'Intern', 'Coordinator', 'Mentor'], required: true }),
        field('number', 'Years of experience', { validation: { min: 0, max: 60 } }),
        field('url', 'Portfolio or profile link'),
        field('long_text', 'Why do you want this role?', { required: true, validation: { minLength: 40 } })] },
      { key: 'survey', name: 'Research survey', description: 'Multi-page survey with demographics, scale questions and consent.', title: 'Community survey', fields: [
        field('statement', 'About this survey', { help: 'This survey takes about three minutes. Answers stay on the organizer server.' }),
        field('single_choice', 'Age group', { options: ['Under 18', '18-24', '25-34', '35-49', '50+'], required: true }),
        field('single_choice', 'How often do you use the service?', { options: ['Daily', 'Weekly', 'Monthly', 'Rarely'], required: true, page: 2 }),
        field('rating', 'How satisfied are you overall?', { required: true, page: 2 }),
        field('long_text', 'One change that would help you most', { page: 2 }),
        field('yes_no', 'May we contact you about follow-up research?', { page: 3 }),
        field('email', 'Email for follow-up', { page: 3 })] },
      { key: 'contact', name: 'Contact form', description: 'A simple website contact form with topic routing.', title: 'Contact us', fields: [
        field('short_text', 'Your name', { required: true }), field('email', 'Email address', { required: true }),
        field('dropdown', 'Topic', { options: ['General question', 'Support', 'Partnership', 'Press'], required: true }),
        field('long_text', 'Message', { required: true, validation: { minLength: 10, maxLength: 4000 } })] },
      { key: 'order', name: 'Order / booking request', description: 'Collect orders or booking requests without a payment gateway.', title: 'Order request', fields: [
        field('short_text', 'Name', { required: true }), field('phone', 'Phone number', { required: true }),
        field('multi_choice', 'Items', { options: ['Item A', 'Item B', 'Item C'], required: true }),
        field('number', 'Quantity', { required: true, validation: { min: 1, max: 100 } }),
        field('date', 'Preferred date'), field('long_text', 'Delivery notes')] },
    ];
  }
  function defaultSettings() {
    return { closeAt: null, responseCap: null, thankYouMessage: 'Thank you. Your response has been recorded.', redirectUrl: '', onePerEmail: false, showProgress: true, collectEmail: false };
  }
  function seed() {
    var now = Date.now();
    var owner = { id: uid('usr_'), name: 'Demo Owner', email: 'demo@formharbor.local', password: 'demo1234', role: 'owner', createdAt: new Date(now).toISOString() };
    var editor = { id: uid('usr_'), name: 'Demo Editor', email: 'editor@formharbor.local', password: 'demo1234', role: 'editor', createdAt: new Date(now).toISOString() };
    var db = { users: [owner, editor], forms: [], responses: [], events: [], webhooks: [], deliveries: [], tokens: [], audit: [], sessionUserId: null };
    var tpls = {};
    templates().forEach(function (t) { tpls[t.key] = t; });
    function makeForm(tpl, description, theme, status, settings) {
      var form = {
        id: uid('frm_'), slug: slugify(tpl.title), ownerId: owner.id, title: tpl.title,
        description: description, fields: JSON.parse(JSON.stringify(tpl.fields)), theme: theme,
        status: status, settings: Object.assign(defaultSettings(), settings || {}),
        createdAt: new Date(now).toISOString(), updatedAt: new Date(now).toISOString(),
      };
      db.forms.push(form);
      return form;
    }
    var registration = makeForm(tpls.registration, 'Register for the spring community workshop. Seats are limited, so reserve early.', 'harbor', 'published', { responseCap: 120, collectEmail: true, thankYouMessage: 'You are on the list. We will email your seat confirmation soon.' });
    var feedback = makeForm(tpls.feedback, 'Two minutes, honest answers. It helps us plan the next session.', 'plum', 'published', { thankYouMessage: 'Thanks for the feedback.' });
    var survey = makeForm(tpls.survey, 'A short multi-page survey with conditional follow-up.', 'forest', 'draft', {});
    var yesField = survey.fields.filter(function (f) { return f.type === 'yes_no'; })[0];
    var emailField = survey.fields.filter(function (f) { return f.type === 'email'; })[0];
    if (yesField && emailField) emailField.logic = { action: 'show', fieldId: yesField.id, operator: 'equals', value: 'yes' };
    var names = ['Ayesha Rahman', 'Tanvir Hasan', 'Maria Gomez', 'Kenji Sato', 'Priya Nair', 'Lucas Meyer', 'Fatima Noor', 'Diego Alvarez', 'Mei Chen', 'Sara Lindqvist', 'Omar Farouk', 'Nina Petrova'];
    var tickets = ['Student', 'General', 'Member'];
    names.forEach(function (name, i) {
      var at = new Date(now - (i % 9) * 86400000 - i * 3600000).toISOString();
      var f = registration.fields; var answers = {};
      answers[f[0].id] = name;
      answers[f[1].id] = name.toLowerCase().replace(/[^a-z]+/g, '.') + '@example.com';
      answers[f[2].id] = '+8801' + String(700000000 + i * 137);
      answers[f[3].id] = tickets[i % 3];
      answers[f[4].id] = i % 2 ? ['Morning', 'Afternoon'] : ['Morning'];
      if (i % 3 === 0) answers[f[5].id] = 'Vegetarian lunch, please.';
      db.responses.push({ id: uid('rsp_'), formId: registration.id, answers: answers, email: answers[f[1].id], submittedAt: at, starred: i === 0, archived: false, meta: {} });
      db.events.push({ id: uid('evt_'), formId: registration.id, type: 'view', at: at });
      db.events.push({ id: uid('evt_'), formId: registration.id, type: 'start', at: at });
      if (i % 2 === 0) db.events.push({ id: uid('evt_'), formId: registration.id, type: 'view', at: at });
    });
    for (var i = 0; i < 8; i++) {
      var at2 = new Date(now - (i % 6) * 86400000 - i * 7200000).toISOString();
      var ff = feedback.fields; var a2 = {};
      a2[ff[0].id] = 3 + (i % 3);
      a2[ff[1].id] = ['Yes', 'Yes', 'Maybe', 'Yes'][i % 4];
      a2[ff[2].id] = ['Clear examples', 'Friendly pace', 'Great handouts', 'Started on time'][i % 4];
      if (i % 2) a2[ff[3].id] = 'More practice exercises, please.';
      db.responses.push({ id: uid('rsp_'), formId: feedback.id, answers: a2, email: '', submittedAt: at2, starred: false, archived: i === 7, meta: {} });
      db.events.push({ id: uid('evt_'), formId: feedback.id, type: 'view', at: at2 });
      db.events.push({ id: uid('evt_'), formId: feedback.id, type: 'start', at: at2 });
    }
    db.audit.unshift({ id: uid('aud_'), at: new Date(now).toISOString(), actor: owner.email, action: 'seed', detail: 'Demo workspace seeded' });
    return db;
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* fall through */ }
    var db = seed();
    save(db);
    return db;
  }
  function save(db) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* storage unavailable */ }
  }
  function logicMatches(logic, answers) {
    if (!logic) return true;
    var raw = answers ? answers[logic.fieldId] : undefined;
    var value = Array.isArray(raw) ? raw.join(', ') : String(raw == null ? '' : raw);
    var matched;
    if (logic.operator === 'equals') matched = value.trim().toLowerCase() === String(logic.value).trim().toLowerCase();
    else if (logic.operator === 'not_equals') matched = value.trim().toLowerCase() !== String(logic.value).trim().toLowerCase();
    else if (logic.operator === 'contains') matched = value.toLowerCase().indexOf(String(logic.value).toLowerCase()) >= 0;
    else if (logic.operator === 'is_set') matched = value.trim().length > 0;
    else matched = true;
    return logic.action === 'hide' ? !matched : matched;
  }
  function validate(form, answers) {
    var errors = {}; var clean = {};
    form.fields.forEach(function (f) {
      if (DISPLAY.indexOf(f.type) >= 0 || !logicMatches(f.logic, answers)) return;
      var value = answers ? answers[f.id] : undefined;
      if (f.type === 'multi_choice') value = Array.isArray(value) ? value.filter(function (v) { return f.options.indexOf(v) >= 0; }) : [];
      else if (f.type === 'yes_no') value = value === 'yes' || value === 'no' ? value : '';
      else if (f.type === 'rating' || f.type === 'number') value = value === '' || value == null ? '' : Number(value);
      else value = String(value == null ? '' : value).trim();
      var empty = value === '' || (Array.isArray(value) && !value.length);
      if (empty) { if (f.required) errors[f.id] = 'This field is required.'; return; }
      var v = f.validation || {};
      if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) errors[f.id] = 'Enter a valid email address.';
      else if (f.type === 'url' && !/^https?:\/\//.test(value)) errors[f.id] = 'Enter a valid http(s) URL.';
      else if (f.type === 'phone' && !/^[+()\-.\s\d]{6,20}$/.test(value)) errors[f.id] = 'Enter a valid phone number.';
      else if ((f.type === 'number' || f.type === 'rating') && !isFinite(value)) errors[f.id] = 'Enter a number.';
      else if (f.type === 'rating' && (value < 1 || value > (v.max || 5))) errors[f.id] = 'Pick a rating between 1 and ' + (v.max || 5) + '.';
      else if (CHOICE.indexOf(f.type) >= 0 && f.type !== 'multi_choice' && f.options.indexOf(value) < 0) errors[f.id] = 'Pick one of the listed options.';
      if (!errors[f.id] && typeof value === 'number') {
        if (v.min !== undefined && value < v.min) errors[f.id] = 'Must be at least ' + v.min + '.';
        if (v.max !== undefined && value > v.max && f.type !== 'rating') errors[f.id] = 'Must be at most ' + v.max + '.';
      }
      if (!errors[f.id] && typeof value === 'string') {
        if (v.minLength !== undefined && value.length < v.minLength) errors[f.id] = 'Use at least ' + v.minLength + ' characters.';
        if (v.maxLength !== undefined && value.length > v.maxLength) errors[f.id] = 'Use at most ' + v.maxLength + ' characters.';
        if (v.pattern) { try { if (!(new RegExp(v.pattern)).test(value)) errors[f.id] = 'This does not match the expected format.'; } catch (e) {} }
      }
      if (!errors[f.id]) clean[f.id] = value;
    });
    return { ok: !Object.keys(errors).length, errors: errors, clean: clean };
  }
  function analytics(form, responses, events) {
    var views = events.filter(function (e) { return e.type === 'view'; }).length;
    var starts = events.filter(function (e) { return e.type === 'start'; }).length;
    var days = [];
    for (var i = 13; i >= 0; i--) days.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
    var daily = days.map(function (day) {
      return {
        day: day,
        views: events.filter(function (e) { return e.type === 'view' && e.at.slice(0, 10) === day; }).length,
        responses: responses.filter(function (r) { return r.submittedAt.slice(0, 10) === day; }).length,
      };
    });
    var fieldBreakdown = form.fields.filter(function (f) { return DISPLAY.indexOf(f.type) < 0; }).map(function (f) {
      var values = responses.map(function (r) { return r.answers[f.id]; }).filter(function (v) { return v !== undefined && v !== '' && !(Array.isArray(v) && !v.length); });
      var entry = { fieldId: f.id, label: f.label, type: f.type, answered: values.length };
      if (CHOICE.indexOf(f.type) >= 0 || f.type === 'yes_no') {
        var counts = {};
        values.forEach(function (value) { (Array.isArray(value) ? value : [value]).forEach(function (item) { counts[item] = (counts[item] || 0) + 1; }); });
        entry.choices = Object.keys(counts).map(function (label) { return { label: label, count: counts[label] }; }).sort(function (a, b) { return b.count - a.count; });
      }
      if (f.type === 'rating' || f.type === 'number') {
        var nums = values.map(Number).filter(isFinite);
        entry.average = nums.length ? Math.round(nums.reduce(function (a, b) { return a + b; }, 0) / nums.length * 100) / 100 : null;
        entry.min = nums.length ? Math.min.apply(null, nums) : null;
        entry.max = nums.length ? Math.max.apply(null, nums) : null;
      }
      return entry;
    });
    return {
      views: views, starts: starts, completions: responses.length,
      conversionRate: views ? Math.round(responses.length / views * 1000) / 10 : 0,
      startRate: views ? Math.round(starts / views * 1000) / 10 : 0,
      completionRate: starts ? Math.round(responses.length / starts * 1000) / 10 : 0,
      daily: daily, fieldBreakdown: fieldBreakdown,
    };
  }
  function csvCell(value) {
    var text = Array.isArray(value) ? value.join('; ') : String(value == null ? '' : value);
    return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }
  function responsesCsv(form, responses) {
    var fields = form.fields.filter(function (f) { return DISPLAY.indexOf(f.type) < 0; });
    var rows = [['Response ID', 'Submitted at', 'Email', 'Starred', 'Archived'].concat(fields.map(function (f) { return f.label; }))];
    responses.forEach(function (r) {
      rows.push([r.id, r.submittedAt, r.email || '', r.starred ? 'yes' : 'no', r.archived ? 'yes' : 'no']
        .concat(fields.map(function (f) { return r.answers[f.id] == null ? '' : r.answers[f.id]; })));
    });
    return rows.map(function (row) { return row.map(csvCell).join(','); }).join('\r\n') + '\r\n';
  }

  function createEngine() {
    var db = load();
    function persist() { save(db); }
    function me() { return db.users.filter(function (u) { return u.id === db.sessionUserId; })[0] || null; }
    function pub(u) { return { id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt }; }
    function formSummary(form) {
      return Object.assign({}, form, {
        responseCount: db.responses.filter(function (r) { return r.formId === form.id; }).length,
        viewCount: db.events.filter(function (e) { return e.formId === form.id && e.type === 'view'; }).length,
      });
    }
    function audit(action, detail) {
      var user = me();
      db.audit.unshift({ id: uid('aud_'), at: new Date().toISOString(), actor: user ? user.email : 'public', action: action, detail: detail || '' });
      db.audit = db.audit.slice(0, 500);
    }
    function err(status, message, extra) {
      var e = new Error(message); e.status = status; Object.assign(e, extra || {}); return e;
    }
    function requireRole(min) {
      var user = me();
      if (!user) throw err(401, 'Sign in required.');
      var rank = { viewer: 1, editor: 2, owner: 3 };
      if (rank[user.role] < rank[min]) throw err(403, 'Requires ' + min + ' role.');
      return user;
    }
    function uniqueSlug(base, excludeId) {
      var slug = base; var n = 2;
      while (db.forms.some(function (f) { return f.slug === slug && f.id !== excludeId; })) slug = base + '-' + (n++);
      return slug;
    }
    function createForm(input) {
      var user = me();
      var form = {
        id: uid('frm_'), slug: uniqueSlug(slugify(input.title || 'Untitled form')),
        ownerId: user ? user.id : '', title: input.title || 'Untitled form',
        description: input.description || '', fields: input.fields || [],
        theme: input.theme || 'harbor', status: input.status || 'draft',
        settings: Object.assign(defaultSettings(), input.settings || {}),
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      };
      db.forms.unshift(form);
      return form;
    }
    function availability(form) {
      if (form.status !== 'published') return { open: false, reason: 'This form is not published.' };
      var count = db.responses.filter(function (r) { return r.formId === form.id; }).length;
      if (form.settings.closeAt && new Date(form.settings.closeAt).getTime() < Date.now()) return { open: false, reason: 'This form is closed.' };
      if (form.settings.responseCap && count >= form.settings.responseCap) return { open: false, reason: 'This form has reached its response limit.' };
      return { open: true, reason: '' };
    }

    function request(method, path, body) {
      return Promise.resolve().then(function () {
        var parts = path.split('?')[0].split('/').filter(Boolean);
        var query = {};
        (path.split('?')[1] || '').split('&').forEach(function (pair) {
          var kv = pair.split('='); if (kv[0]) query[kv[0]] = decodeURIComponent(kv[1] || '');
        });
        body = body || {};
        if (path === '/api/health') return { ok: true, app: 'formharbor', version: '1.0.0', demo: true };
        if (path === '/api/auth/register' && method === 'POST') {
          var email = String(body.email || '').trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw err(400, 'Enter a valid email address.');
          if (String(body.password || '').length < 8) throw err(400, 'Password must be at least 8 characters.');
          if (db.users.some(function (u) { return u.email === email; })) throw err(409, 'An account with this email already exists.');
          var user = { id: uid('usr_'), name: body.name || email.split('@')[0], email: email, password: body.password, role: db.users.length ? 'viewer' : 'owner', createdAt: new Date().toISOString() };
          db.users.push(user); db.sessionUserId = user.id; audit('register', ''); persist();
          return { user: pub(user) };
        }
        if (path === '/api/auth/login' && method === 'POST') {
          var found = db.users.filter(function (u) { return u.email === String(body.email || '').trim().toLowerCase() && u.password === body.password; })[0];
          if (!found) throw err(401, 'Email or password is incorrect.');
          db.sessionUserId = found.id; audit('login', ''); persist();
          return { user: pub(found) };
        }
        if (path === '/api/auth/logout') { db.sessionUserId = null; persist(); return { ok: true }; }
        if (path === '/api/auth/me') { var u = me(); if (!u) throw err(401, 'Sign in required.'); return { user: pub(u) }; }
        if (parts[1] === 'public' && parts[2] === 'forms') {
          var form = db.forms.filter(function (f) { return f.slug === parts[3]; })[0];
          if (!form) throw err(404, 'Form not found.');
          var avail = availability(form);
          if (method === 'GET') {
            if (form.status === 'published') db.events.push({ id: uid('evt_'), formId: form.id, type: 'view', at: new Date().toISOString() });
            persist();
            return { form: { id: form.id, slug: form.slug, title: form.title, description: form.description, fields: form.fields, theme: form.theme, settings: form.settings }, availability: avail };
          }
          if (parts[4] === 'start') {
            if (avail.open) db.events.push({ id: uid('evt_'), formId: form.id, type: 'start', at: new Date().toISOString() });
            persist(); return { ok: true };
          }
          if (parts[4] === 'submit') {
            if (!avail.open) throw err(403, avail.reason);
            if (body.website) throw err(400, 'Submission flagged as spam.');
            if (body.startedAt && Date.now() - Number(body.startedAt) < 1500) throw err(400, 'Submission flagged as spam. Wait a moment and try again.');
            var result = validate(form, body.answers || {});
            var email2 = String(body.email || '').trim().toLowerCase();
            if ((form.settings.collectEmail || form.settings.onePerEmail) && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email2)) result.errors._email = 'Enter a valid email address.';
            if (!result.ok || result.errors._email) throw err(422, 'Please fix the highlighted fields.', { fieldErrors: result.errors });
            if (form.settings.onePerEmail && db.responses.some(function (r) { return r.formId === form.id && r.email === email2; })) throw err(409, 'This email has already submitted a response to this form.');
            var response = { id: uid('rsp_'), formId: form.id, answers: result.clean, email: email2, submittedAt: new Date().toISOString(), starred: false, archived: false, meta: {} };
            db.responses.push(response); audit('response', form.slug + ' ' + response.id); persist();
            return { ok: true, responseId: response.id, thankYouMessage: form.settings.thankYouMessage, redirectUrl: form.settings.redirectUrl || '' };
          }
        }
        if (path === '/api/templates') { requireRole('viewer'); return { templates: templates().map(function (t) { return { key: t.key, name: t.name, description: t.description, title: t.title, fieldCount: t.fields.length }; }) }; }
        if (path === '/api/forms/from-template' && method === 'POST') {
          requireRole('editor');
          var tpl = templates().filter(function (t) { return t.key === body.key; })[0];
          if (!tpl) throw err(404, 'Template not found.');
          var created = createForm({ title: tpl.title, description: tpl.description, fields: JSON.parse(JSON.stringify(tpl.fields)), status: 'draft' });
          audit('form.create', created.slug + ' from template ' + tpl.key); persist();
          return { form: formSummary(created) };
        }
        if (path === '/api/forms' && method === 'GET') { requireRole('viewer'); return { forms: db.forms.map(formSummary) }; }
        if (path === '/api/forms' && method === 'POST') {
          requireRole('editor');
          var newForm = createForm(body); audit('form.create', newForm.slug); persist();
          return { form: formSummary(newForm) };
        }
        if (parts[1] === 'forms' && parts[2]) {
          var target = db.forms.filter(function (f) { return f.id === parts[2]; })[0];
          if (!target) throw err(404, 'Form not found.');
          if (method === 'GET' && parts.length === 3) { requireRole('viewer'); return { form: formSummary(target) }; }
          if ((method === 'PUT' || method === 'PATCH') && parts.length === 3) {
            requireRole('editor');
            ['title', 'description', 'fields', 'theme', 'status'].forEach(function (k) { if (body[k] !== undefined) target[k] = body[k]; });
            if (body.settings) target.settings = Object.assign({}, target.settings, body.settings);
            if (body.slug) target.slug = uniqueSlug(slugify(body.slug), target.id);
            target.updatedAt = new Date().toISOString();
            audit('form.update', target.slug); persist();
            return { form: formSummary(target) };
          }
          if (method === 'DELETE' && parts.length === 3) {
            requireRole('editor');
            db.forms = db.forms.filter(function (f) { return f.id !== target.id; });
            db.responses = db.responses.filter(function (r) { return r.formId !== target.id; });
            db.events = db.events.filter(function (e) { return e.formId !== target.id; });
            audit('form.delete', target.slug); persist();
            return { ok: true };
          }
          if (method === 'POST' && parts[3] === 'duplicate') {
            requireRole('editor');
            var copy = createForm({ title: target.title + ' (copy)', description: target.description, fields: JSON.parse(JSON.stringify(target.fields)), theme: target.theme, status: 'draft', settings: JSON.parse(JSON.stringify(target.settings)) });
            audit('form.duplicate', target.slug + ' -> ' + copy.slug); persist();
            return { form: formSummary(copy) };
          }
          if (method === 'GET' && parts[3] === 'analytics') {
            requireRole('viewer');
            return { analytics: analytics(target, db.responses.filter(function (r) { return r.formId === target.id; }), db.events.filter(function (e) { return e.formId === target.id; })) };
          }
          if (method === 'GET' && parts[3] === 'responses' && parts.length === 4) {
            requireRole('viewer');
            var list = db.responses.filter(function (r) { return r.formId === target.id; })
              .sort(function (a, b) { return b.submittedAt.localeCompare(a.submittedAt); });
            if (query.filter === 'starred') list = list.filter(function (r) { return r.starred; });
            if (query.filter === 'archived') list = list.filter(function (r) { return r.archived; });
            if (query.filter === 'inbox') list = list.filter(function (r) { return !r.archived; });
            if (query.q) { var q = query.q.toLowerCase(); list = list.filter(function (r) { return JSON.stringify(r.answers).toLowerCase().indexOf(q) >= 0 || (r.email || '').indexOf(q) >= 0; }); }
            return { responses: list };
          }
          if (parts[3] === 'responses' && parts[4]) {
            var resp = db.responses.filter(function (r) { return r.id === parts[4] && r.formId === target.id; })[0];
            if (!resp) throw err(404, 'Response not found.');
            if (method === 'PATCH') {
              requireRole('editor');
              if (body.starred !== undefined) resp.starred = Boolean(body.starred);
              if (body.archived !== undefined) resp.archived = Boolean(body.archived);
              persist(); return { response: resp };
            }
            if (method === 'DELETE') {
              requireRole('editor');
              db.responses = db.responses.filter(function (r) { return r.id !== resp.id; });
              audit('response.delete', resp.id); persist();
              return { ok: true };
            }
          }
        }
        if (path === '/api/users' && method === 'GET') { requireRole('owner'); return { users: db.users.map(pub) }; }
        if (path === '/api/users' && method === 'POST') {
          requireRole('owner');
          var em = String(body.email || '').trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) throw err(400, 'Enter a valid email address.');
          if (String(body.password || '').length < 8) throw err(400, 'Password must be at least 8 characters.');
          if (db.users.some(function (u) { return u.email === em; })) throw err(409, 'That email already has an account.');
          var createdUser = { id: uid('usr_'), name: body.name || em.split('@')[0], email: em, password: body.password, role: body.role || 'viewer', createdAt: new Date().toISOString() };
          db.users.push(createdUser); audit('user.create', em); persist();
          return { user: pub(createdUser) };
        }
        if (parts[1] === 'users' && parts[2]) {
          var actor = requireRole('owner');
          var victim = db.users.filter(function (u) { return u.id === parts[2]; })[0];
          if (!victim) throw err(404, 'User not found.');
          if (method === 'PATCH') {
            if (body.role) {
              if (victim.id === actor.id && body.role !== 'owner') throw err(400, 'You cannot demote your own owner account.');
              victim.role = body.role;
            }
            if (body.name) victim.name = body.name;
            audit('user.update', victim.email); persist();
            return { user: pub(victim) };
          }
          if (method === 'DELETE') {
            if (victim.id === actor.id) throw err(400, 'You cannot delete your own account.');
            db.users = db.users.filter(function (u) { return u.id !== victim.id; });
            audit('user.delete', victim.email); persist();
            return { ok: true };
          }
        }
        if (path === '/api/webhooks' && method === 'GET') { requireRole('viewer'); return { webhooks: db.webhooks, deliveries: db.deliveries.slice(0, 50) }; }
        if (path === '/api/webhooks' && method === 'POST') {
          requireRole('editor');
          if (!/^https?:\/\//.test(String(body.url || ''))) throw err(400, 'Enter a valid webhook URL.');
          var hook = { id: uid('whk_'), formId: body.formId || '*', url: body.url, active: body.active !== false, createdAt: new Date().toISOString() };
          db.webhooks.unshift(hook); audit('webhook.create', hook.url); persist();
          return { webhook: hook };
        }
        if (parts[1] === 'webhooks' && parts[2]) {
          var wh = db.webhooks.filter(function (w) { return w.id === parts[2]; })[0];
          if (!wh) throw err(404, 'Webhook not found.');
          if (method === 'DELETE') { requireRole('editor'); db.webhooks = db.webhooks.filter(function (w) { return w.id !== wh.id; }); persist(); return { ok: true }; }
          if (method === 'POST' && parts[3] === 'test') {
            requireRole('editor');
            var delivery = { id: uid('dlv_'), webhookId: wh.id, formId: wh.formId, event: 'webhook.test', at: new Date().toISOString(), status: 'failed', statusCode: null, error: 'Demo mode: webhooks fire from the self-hosted server, not the browser demo.' };
            db.deliveries.unshift(delivery); persist();
            return { delivery: delivery };
          }
          if (method === 'PATCH') { requireRole('editor'); if (body.active !== undefined) wh.active = Boolean(body.active); persist(); return { webhook: wh }; }
        }
        if (path === '/api/tokens' && method === 'GET') { requireRole('editor'); return { tokens: db.tokens }; }
        if (path === '/api/tokens' && method === 'POST') {
          requireRole('editor');
          var plain = 'fh_demo_' + uid('');
          var token = { id: uid('tok_'), name: body.name || 'API token', prefix: plain.slice(0, 11), createdAt: new Date().toISOString(), lastUsedAt: null };
          db.tokens.unshift(token); audit('token.create', token.name); persist();
          return { token: token, plainToken: plain };
        }
        if (parts[1] === 'tokens' && parts[2] && method === 'DELETE') {
          requireRole('editor');
          db.tokens = db.tokens.filter(function (t) { return t.id !== parts[2]; }); persist();
          return { ok: true };
        }
        if (path === '/api/audit') { requireRole('owner'); return { audit: db.audit.slice(0, 200) }; }
        if (path === '/api/restore' && method === 'POST') {
          requireRole('owner');
          var incoming = body.db || body;
          if (!incoming || !Array.isArray(incoming.forms) || !Array.isArray(incoming.users)) throw err(400, 'Backup file is missing forms/users arrays.');
          var sessionId = db.sessionUserId;
          db = Object.assign(seed(), incoming, { sessionUserId: sessionId });
          audit('restore', 'Workspace restored from backup'); persist();
          return { ok: true, forms: db.forms.length, responses: db.responses.length };
        }
        throw err(404, 'API route not found.');
      });
    }
    return {
      request: request,
      exportCsv: function (formId) {
        var form = db.forms.filter(function (f) { return f.id === formId; })[0];
        return responsesCsv(form, db.responses.filter(function (r) { return r.formId === formId; }));
      },
      exportJson: function (formId) {
        var form = db.forms.filter(function (f) { return f.id === formId; })[0];
        return JSON.stringify({ form: { id: form.id, slug: form.slug, title: form.title }, exportedAt: new Date().toISOString(), responses: db.responses.filter(function (r) { return r.formId === formId; }) }, null, 2);
      },
      backup: function () {
        var copy = JSON.parse(JSON.stringify(db));
        delete copy.sessionUserId;
        copy.users.forEach(function (u) { delete u.password; });
        return JSON.stringify({ app: 'formharbor', exportedAt: new Date().toISOString(), db: copy }, null, 2);
      },
      reset: function () { db = seed(); persist(); },
    };
  }
  window.FormHarborDemo = { createEngine: createEngine };
})();
