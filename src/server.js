'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { id, nowIso, sha256, isEmail, escapeHtml, slugify, uniqueSlug } = require('./util');
const {
  sanitizeFormInput, validateAnswers, spamScore, formAvailability,
  computeAnalytics, responsesToCsv, templates, publicFormView, ROLES,
} = require('./core');
const { hashPassword, verifyPassword, newSessionToken, newApiToken, hasRole } = require('./auth');
const { Store, seedDemo, emptyDb } = require('./store');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

function createServer(options) {
  const opts = options || {};
  const store = opts.store || new Store(opts.dataFile || process.env.FORMHARBOR_DATA || path.join(__dirname, '..', 'data', 'formharbor.json'));
  if (opts.seed || process.env.FORMHARBOR_SEED === '1') seedDemo(store);
  const rateBuckets = new Map();

  function rateLimited(key, limit, windowMs) {
    const now = Date.now();
    const bucket = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
    bucket.push(now);
    rateBuckets.set(key, bucket);
    return bucket.length > limit;
  }
  function sendJson(res, status, body) {
    const payload = JSON.stringify(body);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(payload) });
    res.end(payload);
  }
  function readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size > 2 * 1024 * 1024) { reject(new Error('Body too large')); req.destroy(); return; }
        chunks.push(chunk);
      });
      req.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        if (!text) return resolve({});
        try { resolve(JSON.parse(text)); } catch { reject(new Error('Invalid JSON body')); }
      });
      req.on('error', reject);
    });
  }
  function parseCookies(req) {
    const out = {};
    for (const part of String(req.headers.cookie || '').split(';')) {
      const idx = part.indexOf('=');
      if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
    return out;
  }
  function currentUser(req) {
    const auth = String(req.headers.authorization || '');
    if (auth.startsWith('Bearer fh_')) {
      const hash = sha256(auth.slice(7));
      const token = store.db.tokens.find((t) => t.hash === hash);
      if (token) {
        token.lastUsedAt = nowIso();
        return store.db.users.find((u) => u.id === token.userId) || null;
      }
      return null;
    }
    const sessionId = parseCookies(req).fh_session;
    if (!sessionId) return null;
    const session = store.db.sessions.find((s) => s.id === sha256(sessionId) && s.expiresAt > Date.now());
    if (!session) return null;
    return store.db.users.find((u) => u.id === session.userId) || null;
  }
  function publicUser(user) {
    return { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt };
  }
  function formSummary(form) {
    const responses = store.responsesFor(form.id);
    const events = store.eventsFor(form.id);
    return {
      ...form,
      responseCount: responses.length,
      viewCount: events.filter((e) => e.type === 'view').length,
    };
  }
  async function dispatchWebhooks(form, response, eventName) {
    const hooks = store.db.webhooks.filter((w) => w.active && (w.formId === form.id || w.formId === '*'));
    for (const hook of hooks) {
      const delivery = {
        id: id('dlv_'), webhookId: hook.id, formId: form.id, event: eventName,
        at: nowIso(), status: 'pending', statusCode: null, error: '',
      };
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(hook.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-FormHarbor-Event': eventName },
          body: JSON.stringify({ event: eventName, form: { id: form.id, slug: form.slug, title: form.title }, response }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        delivery.statusCode = res.status;
        delivery.status = res.ok ? 'delivered' : 'failed';
      } catch (err) {
        delivery.status = 'failed';
        delivery.error = String(err && err.message || err).slice(0, 300);
      }
      store.db.deliveries.unshift(delivery);
      store.db.deliveries = store.db.deliveries.slice(0, 300);
    }
    store.save();
  }

  async function handleApi(req, res, url) {
    const method = req.method;
    const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
    const body = ['POST', 'PUT', 'PATCH'].includes(method) ? await readBody(req) : {};
    const user = currentUser(req);
    const requireRole = (minimum) => {
      if (!user) { sendJson(res, 401, { error: 'Sign in required.' }); return false; }
      if (!hasRole(user, minimum)) { sendJson(res, 403, { error: `Requires ${minimum} role.` }); return false; }
      return true;
    };

    if (url.pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, app: 'formharbor', version: '1.0.0', users: store.db.users.length, forms: store.db.forms.length });
    }
    // ---- Auth ----
    if (url.pathname === '/api/auth/register' && method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!isEmail(email)) return sendJson(res, 400, { error: 'Enter a valid email address.' });
      if (String(body.password || '').length < 8) return sendJson(res, 400, { error: 'Password must be at least 8 characters.' });
      if (store.db.users.some((u) => u.email === email)) return sendJson(res, 409, { error: 'An account with this email already exists.' });
      const isFirst = store.db.users.length === 0;
      const newUser = {
        id: id('usr_'), name: String(body.name || email.split('@')[0]).slice(0, 100), email,
        passwordHash: hashPassword(body.password), role: isFirst ? 'owner' : 'viewer', createdAt: nowIso(),
      };
      store.db.users.push(newUser);
      store.audit(email, 'register', isFirst ? 'First account (owner)' : 'Account created');
      store.save();
      return startSession(res, newUser, 201);
    }
    if (url.pathname === '/api/auth/login' && method === 'POST') {
      const ip = req.socket.remoteAddress || 'unknown';
      if (rateLimited('login:' + ip, 30, 10 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many sign-in attempts. Wait a few minutes.' });
      const email = String(body.email || '').trim().toLowerCase();
      const found = store.db.users.find((u) => u.email === email);
      if (!found || !verifyPassword(body.password || '', found.passwordHash)) {
        return sendJson(res, 401, { error: 'Email or password is incorrect.' });
      }
      store.audit(email, 'login', '');
      store.save();
      return startSession(res, found, 200);
    }
    if (url.pathname === '/api/auth/logout' && method === 'POST') {
      const sessionId = parseCookies(req).fh_session;
      if (sessionId) store.db.sessions = store.db.sessions.filter((s) => s.id !== sha256(sessionId));
      store.save();
      res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'fh_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax' });
      return res.end(JSON.stringify({ ok: true }));
    }
    if (url.pathname === '/api/auth/me' && method === 'GET') {
      if (!user) return sendJson(res, 401, { error: 'Sign in required.' });
      return sendJson(res, 200, { user: publicUser(user) });
    }
    function startSession(response, sessionUser, status) {
      const token = newSessionToken();
      store.db.sessions.push({ id: sha256(token), userId: sessionUser.id, createdAt: Date.now(), expiresAt: Date.now() + 7 * 86400000 });
      store.save();
      response.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': `fh_session=${encodeURIComponent(token)}; Path=/; Max-Age=${7 * 86400}; HttpOnly; SameSite=Lax`,
      });
      response.end(JSON.stringify({ user: publicUser(sessionUser) }));
    }

    // ---- Public form endpoints ----
    if (parts[1] === 'public' && parts[2] === 'forms' && parts[3]) {
      const form = store.formBySlug(parts[3]);
      if (!form) return sendJson(res, 404, { error: 'Form not found.' });
      const availability = formAvailability(form, store.responsesFor(form.id).length);
      if (method === 'GET' && parts.length === 4) {
        if (form.status === 'published') {
          store.db.events.push({ id: id('evt_'), formId: form.id, type: 'view', at: nowIso() });
          store.save();
        }
        return sendJson(res, 200, { form: publicFormView(form), availability });
      }
      if (method === 'POST' && parts[4] === 'start') {
        if (availability.open) {
          store.db.events.push({ id: id('evt_'), formId: form.id, type: 'start', at: nowIso() });
          store.save();
        }
        return sendJson(res, 200, { ok: true });
      }
      if (method === 'POST' && parts[4] === 'submit') {
        if (!availability.open) return sendJson(res, 403, { error: availability.reason });
        const ip = req.socket.remoteAddress || 'unknown';
        if (rateLimited('submit:' + ip + ':' + form.id, 20, 10 * 60 * 1000)) {
          return sendJson(res, 429, { error: 'Too many submissions from this connection. Please wait a few minutes.' });
        }
        const spam = spamScore({ honeypot: body.website, startedAt: body.startedAt, answers: body.answers });
        if (spam.blocked) return sendJson(res, 400, { error: 'Submission flagged as spam. If this is a mistake, wait a moment and try again.', reasons: spam.reasons });
        const { ok, errors, clean } = validateAnswers(form, body.answers || {});
        const email = String(body.email || '').trim().toLowerCase();
        if (form.settings.collectEmail || form.settings.onePerEmail) {
          if (!isEmail(email)) errors._email = 'Enter a valid email address.';
        }
        if (!ok || errors._email) return sendJson(res, 422, { error: 'Please fix the highlighted fields.', fieldErrors: errors });
        if (form.settings.onePerEmail && email
          && store.responsesFor(form.id).some((r) => r.email === email)) {
          return sendJson(res, 409, { error: 'This email has already submitted a response to this form.' });
        }
        const response = {
          id: id('rsp_'), formId: form.id, answers: clean, email,
          submittedAt: nowIso(), starred: false, archived: false,
          meta: { userAgent: String(req.headers['user-agent'] || '').slice(0, 200), referrer: String(req.headers.referer || '').slice(0, 300) },
        };
        store.db.responses.push(response);
        store.audit('public', 'response', `${form.slug} ${response.id}`);
        store.save();
        dispatchWebhooks(form, response, 'response.created').catch(() => {});
        return sendJson(res, 201, {
          ok: true, responseId: response.id,
          thankYouMessage: form.settings.thankYouMessage,
          redirectUrl: form.settings.redirectUrl || '',
        });
      }
      return sendJson(res, 404, { error: 'Not found.' });
    }

    // ---- Templates ----
    if (url.pathname === '/api/templates' && method === 'GET') {
      if (!requireRole('viewer')) return;
      return sendJson(res, 200, { templates: templates().map(({ key, name, description, title, fields }) => ({ key, name, description, title, fieldCount: fields.length })) });
    }
    if (url.pathname === '/api/forms/from-template' && method === 'POST') {
      if (!requireRole('editor')) return;
      const template = templates().find((t) => t.key === body.key);
      if (!template) return sendJson(res, 404, { error: 'Template not found.' });
      const form = store.createForm(user.id, { title: template.title, description: template.description, fields: template.fields, status: 'draft' });
      store.audit(user.email, 'form.create', `${form.slug} from template ${template.key}`);
      store.save();
      return sendJson(res, 201, { form: formSummary(form) });
    }

    // ---- Forms ----
    if (url.pathname === '/api/forms' && method === 'GET') {
      if (!requireRole('viewer')) return;
      return sendJson(res, 200, { forms: store.db.forms.map(formSummary) });
    }
    if (url.pathname === '/api/forms' && method === 'POST') {
      if (!requireRole('editor')) return;
      const form = store.createForm(user.id, body);
      store.audit(user.email, 'form.create', form.slug);
      store.save();
      return sendJson(res, 201, { form: formSummary(form) });
    }
    if (parts[1] === 'forms' && parts[2]) {
      const form = store.formById(parts[2]);
      if (!form) return sendJson(res, 404, { error: 'Form not found.' });
      if (method === 'GET' && parts.length === 3) {
        if (!requireRole('viewer')) return;
        return sendJson(res, 200, { form: formSummary(form) });
      }
      if ((method === 'PUT' || method === 'PATCH') && parts.length === 3) {
        if (!requireRole('editor')) return;
        const clean = sanitizeFormInput(body, form);
        Object.assign(form, clean, { updatedAt: nowIso() });
        if (body.slug && typeof body.slug === 'string') {
          const wanted = slugify(body.slug);
          const taken = new Set(store.db.forms.filter((f) => f.id !== form.id).map((f) => f.slug));
          form.slug = uniqueSlug(wanted, taken);
        }
        store.audit(user.email, 'form.update', form.slug);
        store.save();
        return sendJson(res, 200, { form: formSummary(form) });
      }
      if (method === 'DELETE' && parts.length === 3) {
        if (!requireRole('editor')) return;
        store.db.forms = store.db.forms.filter((f) => f.id !== form.id);
        store.db.responses = store.db.responses.filter((r) => r.formId !== form.id);
        store.db.events = store.db.events.filter((e) => e.formId !== form.id);
        store.audit(user.email, 'form.delete', form.slug);
        store.save();
        return sendJson(res, 200, { ok: true });
      }
      if (method === 'POST' && parts[3] === 'duplicate') {
        if (!requireRole('editor')) return;
        const copy = store.createForm(user.id, { ...form, title: form.title + ' (copy)', status: 'draft' });
        store.audit(user.email, 'form.duplicate', `${form.slug} -> ${copy.slug}`);
        store.save();
        return sendJson(res, 201, { form: formSummary(copy) });
      }
      if (method === 'GET' && parts[3] === 'analytics') {
        if (!requireRole('viewer')) return;
        return sendJson(res, 200, { analytics: computeAnalytics(form, store.responsesFor(form.id), store.eventsFor(form.id)) });
      }
      if (method === 'GET' && parts[3] === 'responses' && parts.length === 4) {
        if (!requireRole('viewer')) return;
        const q = (url.searchParams.get('q') || '').toLowerCase();
        const filter = url.searchParams.get('filter') || 'all';
        let responses = store.responsesFor(form.id);
        if (filter === 'starred') responses = responses.filter((r) => r.starred);
        if (filter === 'archived') responses = responses.filter((r) => r.archived);
        if (filter === 'inbox') responses = responses.filter((r) => !r.archived);
        if (q) {
          responses = responses.filter((r) => JSON.stringify(r.answers).toLowerCase().includes(q) || r.email.includes(q));
        }
        return sendJson(res, 200, { responses });
      }
      if (method === 'GET' && parts[3] === 'export') {
        if (!requireRole('viewer')) return;
        const format = url.searchParams.get('format') || 'csv';
        const responses = store.responsesFor(form.id);
        if (format === 'json') {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="${form.slug}-responses.json"` });
          return res.end(JSON.stringify({ form: { id: form.id, slug: form.slug, title: form.title }, exportedAt: nowIso(), responses }, null, 2));
        }
        res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${form.slug}-responses.csv"` });
        return res.end(responsesToCsv(form, responses));
      }
      if (parts[3] === 'responses' && parts[4]) {
        const response = store.db.responses.find((r) => r.id === parts[4] && r.formId === form.id);
        if (!response) return sendJson(res, 404, { error: 'Response not found.' });
        if (method === 'PATCH') {
          if (!requireRole('editor')) return;
          if (body.starred !== undefined) response.starred = Boolean(body.starred);
          if (body.archived !== undefined) response.archived = Boolean(body.archived);
          store.save();
          return sendJson(res, 200, { response });
        }
        if (method === 'DELETE') {
          if (!requireRole('editor')) return;
          store.db.responses = store.db.responses.filter((r) => r.id !== response.id);
          store.audit(user.email, 'response.delete', response.id);
          store.save();
          return sendJson(res, 200, { ok: true });
        }
      }
    }

    // ---- Users (owner) ----
    if (url.pathname === '/api/users' && method === 'GET') {
      if (!requireRole('owner')) return;
      return sendJson(res, 200, { users: store.db.users.map(publicUser) });
    }
    if (url.pathname === '/api/users' && method === 'POST') {
      if (!requireRole('owner')) return;
      const email = String(body.email || '').trim().toLowerCase();
      if (!isEmail(email)) return sendJson(res, 400, { error: 'Enter a valid email address.' });
      if (String(body.password || '').length < 8) return sendJson(res, 400, { error: 'Password must be at least 8 characters.' });
      if (!ROLES.includes(body.role)) return sendJson(res, 400, { error: 'Role must be owner, editor or viewer.' });
      if (store.db.users.some((u) => u.email === email)) return sendJson(res, 409, { error: 'That email already has an account.' });
      const created = { id: id('usr_'), name: String(body.name || email.split('@')[0]).slice(0, 100), email, passwordHash: hashPassword(body.password), role: body.role, createdAt: nowIso() };
      store.db.users.push(created);
      store.audit(user.email, 'user.create', `${email} (${body.role})`);
      store.save();
      return sendJson(res, 201, { user: publicUser(created) });
    }
    if (parts[1] === 'users' && parts[2]) {
      if (!requireRole('owner')) return;
      const target = store.db.users.find((u) => u.id === parts[2]);
      if (!target) return sendJson(res, 404, { error: 'User not found.' });
      if (method === 'PATCH') {
        if (body.role && ROLES.includes(body.role)) {
          if (target.id === user.id && body.role !== 'owner') return sendJson(res, 400, { error: 'You cannot demote your own owner account.' });
          target.role = body.role;
        }
        if (body.name) target.name = String(body.name).slice(0, 100);
        store.audit(user.email, 'user.update', target.email);
        store.save();
        return sendJson(res, 200, { user: publicUser(target) });
      }
      if (method === 'DELETE') {
        if (target.id === user.id) return sendJson(res, 400, { error: 'You cannot delete your own account.' });
        store.db.users = store.db.users.filter((u) => u.id !== target.id);
        store.db.sessions = store.db.sessions.filter((s) => s.userId !== target.id);
        store.audit(user.email, 'user.delete', target.email);
        store.save();
        return sendJson(res, 200, { ok: true });
      }
    }

    // ---- Webhooks ----
    if (url.pathname === '/api/webhooks' && method === 'GET') {
      if (!requireRole('viewer')) return;
      return sendJson(res, 200, { webhooks: store.db.webhooks, deliveries: store.db.deliveries.slice(0, 50) });
    }
    if (url.pathname === '/api/webhooks' && method === 'POST') {
      if (!requireRole('editor')) return;
      let parsed;
      try { parsed = new URL(String(body.url || '')); } catch { return sendJson(res, 400, { error: 'Enter a valid webhook URL.' }); }
      if (!['http:', 'https:'].includes(parsed.protocol)) return sendJson(res, 400, { error: 'Webhook URL must be http(s).' });
      const hook = {
        id: id('whk_'), formId: body.formId || '*', url: parsed.toString(),
        active: body.active !== false, createdAt: nowIso(), createdBy: user.email,
      };
      store.db.webhooks.unshift(hook);
      store.audit(user.email, 'webhook.create', hook.url);
      store.save();
      return sendJson(res, 201, { webhook: hook });
    }
    if (parts[1] === 'webhooks' && parts[2]) {
      const hook = store.db.webhooks.find((w) => w.id === parts[2]);
      if (!hook) return sendJson(res, 404, { error: 'Webhook not found.' });
      if (method === 'DELETE') {
        if (!requireRole('editor')) return;
        store.db.webhooks = store.db.webhooks.filter((w) => w.id !== hook.id);
        store.save();
        return sendJson(res, 200, { ok: true });
      }
      if (method === 'POST' && parts[3] === 'test') {
        if (!requireRole('editor')) return;
        const form = hook.formId !== '*' ? store.formById(hook.formId) : (store.db.forms[0] || { id: 'test', slug: 'test', title: 'Test form' });
        await dispatchWebhooks(form, { id: 'rsp_test', answers: {}, email: '', submittedAt: nowIso(), test: true }, 'webhook.test');
        const delivery = store.db.deliveries.find((d) => d.webhookId === hook.id);
        return sendJson(res, 200, { delivery });
      }
      if (method === 'PATCH') {
        if (!requireRole('editor')) return;
        if (body.active !== undefined) hook.active = Boolean(body.active);
        store.save();
        return sendJson(res, 200, { webhook: hook });
      }
    }

    // ---- API tokens ----
    if (url.pathname === '/api/tokens' && method === 'GET') {
      if (!requireRole('editor')) return;
      return sendJson(res, 200, { tokens: store.db.tokens.map(({ hash, ...rest }) => rest) });
    }
    if (url.pathname === '/api/tokens' && method === 'POST') {
      if (!requireRole('editor')) return;
      const plain = newApiToken();
      const token = {
        id: id('tok_'), name: String(body.name || 'API token').slice(0, 100),
        prefix: plain.slice(0, 11), hash: sha256(plain), userId: user.id,
        createdAt: nowIso(), lastUsedAt: null,
      };
      store.db.tokens.unshift(token);
      store.audit(user.email, 'token.create', token.name);
      store.save();
      const { hash, ...safe } = token;
      return sendJson(res, 201, { token: safe, plainToken: plain });
    }
    if (parts[1] === 'tokens' && parts[2] && method === 'DELETE') {
      if (!requireRole('editor')) return;
      store.db.tokens = store.db.tokens.filter((t) => t.id !== parts[2]);
      store.save();
      return sendJson(res, 200, { ok: true });
    }

    // ---- Versioned REST API (token or session) ----
    if (url.pathname === '/api/v1/forms' && method === 'GET') {
      if (!requireRole('viewer')) return;
      return sendJson(res, 200, { forms: store.db.forms.map((f) => ({ id: f.id, slug: f.slug, title: f.title, status: f.status, responseCount: store.responsesFor(f.id).length, updatedAt: f.updatedAt })) });
    }
    if (parts[1] === 'v1' && parts[2] === 'forms' && parts[3] && parts[4] === 'responses' && method === 'GET') {
      if (!requireRole('viewer')) return;
      const form = store.formById(parts[3]) || store.formBySlug(parts[3]);
      if (!form) return sendJson(res, 404, { error: 'Form not found.' });
      return sendJson(res, 200, { responses: store.responsesFor(form.id) });
    }

    // ---- Audit, backup, restore ----
    if (url.pathname === '/api/audit' && method === 'GET') {
      if (!requireRole('owner')) return;
      return sendJson(res, 200, { audit: store.db.audit.slice(0, 200) });
    }
    if (url.pathname === '/api/backup' && method === 'GET') {
      if (!requireRole('owner')) return;
      const { sessions, ...rest } = store.db;
      res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="formharbor-backup.json"' });
      return res.end(JSON.stringify({ app: 'formharbor', exportedAt: nowIso(), db: rest }, null, 2));
    }
    if (url.pathname === '/api/restore' && method === 'POST') {
      if (!requireRole('owner')) return;
      const incoming = body.db || body;
      if (!incoming || !Array.isArray(incoming.forms) || !Array.isArray(incoming.users)) {
        return sendJson(res, 400, { error: 'Backup file is missing forms/users arrays.' });
      }
      const sessions = store.db.sessions;
      store.db = Object.assign(emptyDb(), incoming, { sessions });
      store.audit(user.email, 'restore', 'Workspace restored from backup');
      store.save();
      return sendJson(res, 200, { ok: true, forms: store.db.forms.length, responses: store.db.responses.length });
    }

    return sendJson(res, 404, { error: 'API route not found.' });
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    try {
      if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
      if (url.pathname.startsWith('/embed/') && url.pathname.endsWith('.js')) {
        const slug = url.pathname.slice('/embed/'.length, -3);
        const form = store.formBySlug(slug);
        res.writeHead(form ? 200 : 404, { 'Content-Type': 'text/javascript; charset=utf-8' });
        if (!form) return res.end('// FormHarbor: form not found');
        const origin = `http://${req.headers.host || 'localhost'}`;
        return res.end(`(function(){var f=document.createElement('iframe');f.src=${JSON.stringify(origin + '/?form=' + form.slug)};f.style.cssText='width:100%;min-height:640px;border:0;border-radius:16px';f.title=${JSON.stringify(form.title)};f.loading='lazy';document.currentScript.parentNode.insertBefore(f,document.currentScript.nextSibling);})();`);
      }
      // SPA + static assets. Public form links use /f/<slug> and fall back to index.
      let filePath = path.join(PUBLIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
      if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(PUBLIC_DIR, 'index.html');
      }
      const ext = path.extname(filePath);
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      });
      return res.end(fs.readFileSync(filePath));
    } catch (err) {
      if (!res.headersSent) sendJson(res, err.message === 'Invalid JSON body' ? 400 : 500, { error: err.message || 'Server error' });
      else res.end();
    }
  });
  server.store = store;
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 4330);
  const server = createServer({});
  server.listen(port, () => {
    console.log(`FormHarbor listening on http://localhost:${port}`);
    if (server.store.db.users.length === 0) {
      console.log('No accounts yet. Open the app and register: the first account becomes the owner.');
      console.log('Tip: run `node src/cli.js seed` for a demo workspace (demo@formharbor.local / demo1234).');
    }
  });
}
module.exports = { createServer };
