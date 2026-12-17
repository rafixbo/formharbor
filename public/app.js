'use strict';
/* FormHarbor SPA: dashboard, visual builder, response inbox, analytics,
   settings and the public form renderer. Talks to the REST API when the
   server is present; falls back to the in-browser demo engine on static
   hosting (GitHub Pages) so the demo is fully interactive. */
(function () {
  var app = document.getElementById('app');
  var state = { user: null, demo: false, engine: null, forms: [] };
  var THEMES = [
    { key: 'harbor', name: 'Harbor Teal', accent: '#0e7490', accentDark: '#22d3ee' },
    { key: 'plum', name: 'Plum', accent: '#7c3aed', accentDark: '#a78bfa' },
    { key: 'rose', name: 'Rose', accent: '#be123c', accentDark: '#fb7185' },
    { key: 'forest', name: 'Forest', accent: '#15803d', accentDark: '#4ade80' },
    { key: 'amber', name: 'Amber', accent: '#b45309', accentDark: '#fbbf24' },
    { key: 'slate', name: 'Slate', accent: '#334155', accentDark: '#94a3b8' },
  ];
  var FIELD_TYPES = [
    ['short_text', 'Short text'], ['long_text', 'Long text'], ['email', 'Email'],
    ['phone', 'Phone'], ['number', 'Number'], ['single_choice', 'Single choice'],
    ['multi_choice', 'Multiple choice'], ['dropdown', 'Dropdown'], ['rating', 'Rating'],
    ['date', 'Date'], ['yes_no', 'Yes / No'], ['url', 'URL'],
    ['file_name', 'File name / reference'], ['section', 'Section heading'], ['statement', 'Statement'],
  ];
  var ICONS = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    form: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
    inbox: '<path d="M3 13h5l2 3h4l2-3h5"/><path d="M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z"/>',
    share: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.6 10.6l6.8-3.2M8.6 13.4l6.8 3.2"/>',
    hook: '<path d="M9 17H7a5 5 0 0 1 0-10h2M15 7h2a5 5 0 0 1 0 10h-2M8 12h8"/>',
    shield: '<path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8z"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10h14V9M10 13h4"/>',
    download: '<path d="M12 3v12M6 10l6 6 6-6M4 21h16"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 15.3c1.7.7 2.7 2.2 3 4.7"/>',
    key: '<circle cx="8" cy="15" r="4.5"/><path d="M11.2 11.8L20 3M16 7l3 3M13.5 9.5l2 2"/>',
    bolt: '<path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5z"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    link: '<path d="M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    hash: '<path d="M9 3L7 21M17 3l-2 18M4 8h17M3 16h17"/>',
    toggle: '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="16" cy="12" r="3"/>',
    heading: '<path d="M6 4v16M18 4v16M6 12h12"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    file: '<path d="M6 2h8l5 5v15H6z"/><path d="M14 2v5h5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/>',
  };
  function icon(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.form) + '</svg>';
  }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function toast(message) {
    var el = document.getElementById('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) +
      ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }
  function themeAccent(key) {
    var theme = THEMES.filter(function (t) { return t.key === key; })[0] || THEMES[0];
    return document.documentElement.dataset.theme === 'dark' ? theme.accentDark : theme.accent;
  }
  function applyAccent(key) {
    var theme = THEMES.filter(function (t) { return t.key === key; })[0] || THEMES[0];
    var root = document.documentElement;
    root.style.setProperty('--accent', document.documentElement.dataset.theme === 'dark' ? theme.accentDark : theme.accent);
    root.style.setProperty('--accent-strong', document.documentElement.dataset.theme === 'dark' ? theme.accentDark : theme.accent);
  }
  function resetAccent() {
    document.documentElement.style.removeProperty('--accent');
    document.documentElement.style.removeProperty('--accent-strong');
  }

  /* ---------- API layer (server or demo engine) ---------- */
  function api(method, path, body) {
    if (state.demo) return state.engine.request(method, path, body);
    return fetch(path, {
      method: method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.error || ('Request failed (' + res.status + ')'));
          err.status = res.status;
          err.fieldErrors = data.fieldErrors;
          throw err;
        }
        return data;
      });
    });
  }
  function download(filename, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function exportResponses(form, format) {
    if (state.demo) {
      download(form.slug + '-responses.' + format,
        format === 'json' ? state.engine.exportJson(form.id) : state.engine.exportCsv(form.id),
        format === 'json' ? 'application/json' : 'text/csv');
      toast('Export downloaded.');
      return;
    }
    window.location.href = '/api/forms/' + form.id + '/export?format=' + format;
  }

  /* ---------- Chrome ---------- */
  function header(active) {
    var user = state.user;
    var links = user ? [
      ['#/dashboard', 'Forms', 'dashboard'],
      ['#/templates', 'Templates', 'templates'],
      ['#/integrations', 'Integrations', 'integrations'],
      ['#/settings', 'Settings', 'settings'],
    ] : [];
    return '<header class="topbar"><div class="topbar-inner">' +
      '<a class="brand" href="' + (user ? '#/dashboard' : '#/') + '"><img src="icon.svg" alt="">FormHarbor</a>' +
      (state.demo ? '<span class="demo-pill" title="Static demo: data stays in your browser">Demo mode</span>' : '') +
      '<nav class="nav" id="main-nav" aria-label="Main">' +
      links.map(function (l) { return '<a href="' + l[0] + '" class="' + (active === l[2] ? 'active' : '') + '">' + l[1] + '</a>'; }).join('') +
      '</nav><div class="spacer"></div>' +
      (user ? '<span class="muted small" title="' + esc(user.email) + '">' + esc(user.name) + ' · ' + esc(user.role) + '</span>' : '') +
      '<button class="icon-btn" id="theme-btn" aria-label="Toggle dark mode">' + icon(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon') + '</button>' +
      (user
        ? '<button class="btn secondary small" id="logout-btn">Sign out</button>'
        : '<a class="btn secondary small" href="#/login">Sign in</a><a class="btn small" href="#/register">Get started</a>') +
      (user ? '<button class="icon-btn" id="menu-btn" aria-label="Open menu">' + icon('menu') + '</button>' : '') +
      '</div></header>';
  }
  function bindChrome() {
    var themeBtn = document.getElementById('theme-btn');
    if (themeBtn) themeBtn.addEventListener('click', function () {
      var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('fh-theme', next); } catch (e) {}
      render();
    });
    var logout = document.getElementById('logout-btn');
    if (logout) logout.addEventListener('click', function () {
      api('POST', '/api/auth/logout').then(function () {
        state.user = null;
        location.hash = '#/';
        render();
      });
    });
    var menu = document.getElementById('menu-btn');
    if (menu) menu.addEventListener('click', function () {
      document.getElementById('main-nav').classList.toggle('open');
    });
  }
  function page(active, inner) {
    resetAccent();
    app.innerHTML = header(active) + '<main class="wrap" id="main">' + inner + '</main>';
    bindChrome();
    window.scrollTo(0, 0);
  }
  function loadingPage(active, title) {
    page(active, '<h1>' + esc(title) + '</h1><div class="grid cols-3">' +
      '<div class="card"><div class="skeleton" style="height:90px"></div></div>'.repeat(3) + '</div>');
  }
  function errorBox(message) {
    return '<div class="alert error" role="alert">' + esc(message) + '</div>';
  }
  function publicUrl(form) {
    return location.origin + location.pathname + '#/f/' + form.slug;
  }

  /* ---------- Landing ---------- */
  function viewLanding() {
    var features = [
      ['form', 'Visual builder, 15 field types', 'Short and long text, choices, ratings, dates, yes/no, sections and more. Reorder, duplicate, split into pages.'],
      ['layers', 'Conditional logic', 'Show or hide questions based on earlier answers, so people only see what applies to them.'],
      ['inbox', 'Response inbox', 'Search, star and archive responses. Export clean CSV or JSON whenever you need the data elsewhere.'],
      ['chart', 'Honest analytics', 'Views, starts, completions, conversion and per-field breakdowns. No third-party trackers, ever.'],
      ['hook', 'Webhooks + REST API', 'Push every submission to your own systems, or pull forms and responses with API tokens.'],
      ['shield', 'Spam protection built in', 'Honeypot, timing checks and rate limits stop bots without annoying captchas for real people.'],
    ];
    page('home',
      '<section class="hero"><h1>Your forms. Your server.<br>No response caps.</h1>' +
      '<p class="lede">FormHarbor is a self-hosted form and survey platform for teams, teachers, student organizations and small businesses who collect registrations, feedback and applications every day — without paying per response or handing data to a SaaS.</p>' +
      '<div class="hero-cta"><a class="btn" href="#/register">' + icon('plus') + 'Create your workspace</a>' +
      '<a class="btn secondary" href="#/login">Try the demo</a></div>' +
      '<p class="muted small">Zero dependencies · one Node.js process · Docker ready · MIT licensed</p></section>' +
      '<h2>Everything a form tool should do</h2><div class="grid cols-3">' +
      features.map(function (f) {
        return '<article class="card feature-card">' + icon(f[0]) + '<h3>' + f[1] + '</h3><p class="muted">' + f[2] + '</p></article>';
      }).join('') + '</div>' +
      '<h2>Why self-host?</h2><div class="card"><div class="table-scroll"><table>' +
      '<thead><tr><th></th><th>Hosted form SaaS free plans</th><th>FormHarbor</th></tr></thead><tbody>' +
      '<tr><td><strong>Responses</strong></td><td>Often capped at 10–100 per month</td><td>Unlimited — your disk is the only limit</td></tr>' +
      '<tr><td><strong>Conditional logic</strong></td><td>Frequently a paid feature</td><td>Included</td></tr>' +
      '<tr><td><strong>Where data lives</strong></td><td>Vendor cloud, vendor terms</td><td>Your server, one JSON file you can back up</td></tr>' +
      '<tr><td><strong>Cost</strong></td><td>Per-seat, per-response pricing</td><td>Free and open source (MIT)</td></tr>' +
      '</tbody></table></div></div>' +
      '<h2>Run it in one command</h2><div class="code-block mono">docker run -d -p 4330:4330 -v formharbor:/data ghcr.io/rafixbo/formharbor:latest\n# or, with Node.js 20+:\nnpm start</div>' +
      '<p class="muted">The first account you register becomes the owner. Add editors and viewers from Settings.</p>');
  }

  /* ---------- Auth ---------- */
  function viewAuth(mode) {
    var isRegister = mode === 'register';
    page('auth',
      '<div class="card auth-card"><h1 style="margin-top:0;font-size:1.6rem">' + (isRegister ? 'Create your workspace' : 'Welcome back') + '</h1>' +
      '<p class="muted">' + (isRegister
        ? 'The first account on a fresh server becomes the owner.'
        : 'Sign in to manage your forms and responses.') + '</p>' +
      '<div id="auth-error"></div>' +
      '<form id="auth-form" novalidate>' +
      (isRegister ? '<div class="field"><label for="name">Your name</label><input class="input" id="name" autocomplete="name" placeholder="Alex Rahman"></div>' : '') +
      '<div class="field"><label for="email">Email</label><input class="input" id="email" type="email" autocomplete="email" required placeholder="you@example.com"></div>' +
      '<div class="field"><label for="password">Password</label><input class="input" id="password" type="password" autocomplete="' + (isRegister ? 'new-password' : 'current-password') + '" required placeholder="At least 8 characters"></div>' +
      '<button class="btn" style="width:100%" type="submit">' + (isRegister ? 'Create workspace' : 'Sign in') + '</button></form>' +
      (state.demo ? '<div class="alert info" style="margin-top:16px">Demo workspace: <strong>demo@formharbor.local</strong> / <strong>demo1234</strong> — data stays in your browser.</div>' : '') +
      '<p class="muted small" style="margin-top:16px">' + (isRegister
        ? 'Already have an account? <a href="#/login">Sign in</a>'
        : 'New to FormHarbor? <a href="#/register">Create a workspace</a>') + '</p></div>');
    document.getElementById('auth-form').addEventListener('submit', function (event) {
      event.preventDefault();
      var body = {
        email: document.getElementById('email').value,
        password: document.getElementById('password').value,
      };
      if (isRegister) body.name = document.getElementById('name').value;
      api('POST', '/api/auth/' + (isRegister ? 'register' : 'login'), body).then(function (data) {
        state.user = data.user;
        toast('Signed in as ' + data.user.email);
        location.hash = '#/dashboard';
        render();
      }).catch(function (err) {
        document.getElementById('auth-error').innerHTML = errorBox(err.message);
      });
    });
  }

  /* ---------- Dashboard ---------- */
  function viewDashboard() {
    loadingPage('dashboard', 'Your forms');
    api('GET', '/api/forms').then(function (data) {
      state.forms = data.forms;
      var totalResponses = data.forms.reduce(function (sum, f) { return sum + f.responseCount; }, 0);
      var totalViews = data.forms.reduce(function (sum, f) { return sum + f.viewCount; }, 0);
      var published = data.forms.filter(function (f) { return f.status === 'published'; }).length;
      var cards = data.forms.map(function (form) {
        return '<article class="card"><div class="row between"><span class="badge ' + form.status + '">' + form.status + '</span>' +
          '<span class="muted small">' + form.fields.length + ' fields</span></div>' +
          '<h3 style="margin-top:10px"><a href="#/forms/' + form.id + '/build" style="color:inherit;text-decoration:none">' + esc(form.title) + '</a></h3>' +
          '<p class="muted small">' + esc(form.description || 'No description yet.') + '</p>' +
          '<div class="row" style="gap:18px;margin:12px 0"><span><strong>' + form.responseCount + '</strong> <span class="muted small">responses</span></span>' +
          '<span><strong>' + form.viewCount + '</strong> <span class="muted small">views</span></span></div>' +
          '<div class="row"><a class="btn small" href="#/forms/' + form.id + '/build">Edit</a>' +
          '<a class="btn secondary small" href="#/forms/' + form.id + '/responses">Responses</a>' +
          '<a class="btn ghost small" href="#/f/' + form.slug + '" target="_blank" rel="noopener">' + icon('eye') + 'View</a></div></article>';
      }).join('');
      page('dashboard',
        '<div class="row between"><div><h1>Your forms</h1><p class="lede" style="margin-bottom:0">Build, publish and collect — unlimited.</p></div>' +
        '<div class="row"><a class="btn secondary" href="#/templates">From template</a>' +
        '<button class="btn" id="new-form">' + icon('plus') + 'New form</button></div></div>' +
        '<div class="grid cols-4" style="margin:22px 0">' +
        statCard(data.forms.length, 'Forms') + statCard(published, 'Published') +
        statCard(totalResponses, 'Responses') + statCard(totalViews, 'Views') + '</div>' +
        (data.forms.length
          ? '<div class="grid cols-2">' + cards + '</div>'
          : '<div class="card empty">' + icon('form') + '<h3>No forms yet</h3><p>Create your first form or start from a template.</p>' +
            '<div class="row" style="justify-content:center"><button class="btn" id="new-form-empty">New form</button>' +
            '<a class="btn secondary" href="#/templates">Browse templates</a></div></div>'));
      function createBlank() {
        api('POST', '/api/forms', { title: 'Untitled form', fields: [] }).then(function (result) {
          location.hash = '#/forms/' + result.form.id + '/build';
          render();
        }).catch(function (err) { toast(err.message); });
      }
      ['new-form', 'new-form-empty'].forEach(function (idName) {
        var btn = document.getElementById(idName);
        if (btn) btn.addEventListener('click', createBlank);
      });
    }).catch(handleAuthError);
  }
  function statCard(num, label) {
    return '<div class="card"><div class="stat-num">' + num + '</div><div class="stat-label">' + label + '</div></div>';
  }
  function handleAuthError(err) {
    if (err.status === 401) { state.user = null; location.hash = '#/login'; render(); }
    else page('dashboard', '<h1>Something went wrong</h1>' + errorBox(err.message));
  }

  /* ---------- Templates ---------- */
  function viewTemplates() {
    loadingPage('templates', 'Templates');
    api('GET', '/api/templates').then(function (data) {
      page('templates',
        '<h1>Start from a template</h1><p class="lede">Six production-ready starting points. Everything stays editable after you pick one.</p>' +
        '<div class="grid cols-3">' + data.templates.map(function (tpl) {
          return '<article class="card feature-card">' + icon('layers') + '<h3>' + esc(tpl.name) + '</h3>' +
            '<p class="muted">' + esc(tpl.description) + '</p>' +
            '<p class="small muted">' + tpl.fieldCount + ' fields</p>' +
            '<button class="btn small" data-template="' + tpl.key + '">Use template</button></article>';
        }).join('') + '</div>');
      document.querySelectorAll('[data-template]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          api('POST', '/api/forms/from-template', { key: btn.dataset.template }).then(function (result) {
            toast('Template copied into a new draft form.');
            location.hash = '#/forms/' + result.form.id + '/build';
            render();
          }).catch(function (err) { toast(err.message); });
        });
      });
    }).catch(handleAuthError);
  }

  /* ---------- Form workspace ---------- */
  function formTabs(form, active) {
    var tabs = [
      ['build', 'Builder'], ['share', 'Share'], ['responses', 'Responses (' + form.responseCount + ')'],
      ['analytics', 'Analytics'], ['settings', 'Form settings'],
    ];
    return '<p class="small muted" style="margin:22px 0 0"><a href="#/dashboard">Forms</a> / ' + esc(form.title) + '</p>' +
      '<div class="row between"><h1 style="margin-top:6px">' + esc(form.title) + '</h1>' +
      '<span class="badge ' + form.status + '">' + form.status + '</span></div>' +
      '<nav class="tabs" aria-label="Form sections">' + tabs.map(function (t) {
        return '<a href="#/forms/' + form.id + '/' + t[0] + '" class="' + (active === t[0] ? 'active' : '') + '">' + t[1] + '</a>';
      }).join('') + '</nav>';
  }
  function loadForm(id) {
    return api('GET', '/api/forms/' + id).then(function (data) { return data.form; });
  }
  function saveForm(form, extra) {
    var payload = Object.assign({
      title: form.title, description: form.description, fields: form.fields,
      theme: form.theme, status: form.status, settings: form.settings, slug: form.slug,
    }, extra || {});
    return api('PUT', '/api/forms/' + form.id, payload).then(function (data) {
      toast('Saved.');
      return data.form;
    });
  }
  function fieldTypeLabel(type) {
    var found = FIELD_TYPES.filter(function (t) { return t[0] === type; })[0];
    return found ? found[1] : type;
  }
  function fieldTypeIcon(type) {
    var map = {
      short_text: 'text', long_text: 'text', email: 'mail', phone: 'phone', number: 'hash',
      single_choice: 'list', multi_choice: 'list', dropdown: 'list', rating: 'star',
      date: 'calendar', yes_no: 'toggle', url: 'link', file_name: 'file',
      section: 'heading', statement: 'info',
    };
    return map[type] || 'form';
  }
  function newField(type) {
    var label = {
      short_text: 'Short answer', long_text: 'Long answer', email: 'Email address', phone: 'Phone number',
      number: 'Number', single_choice: 'Choose one', multi_choice: 'Choose all that apply',
      dropdown: 'Select an option', rating: 'How would you rate this?', date: 'Pick a date',
      yes_no: 'Yes or no?', url: 'Link (URL)', file_name: 'File name or reference',
      section: 'New section', statement: 'Please read',
    }[type] || 'Question';
    return {
      id: 'fld_' + Math.random().toString(36).slice(2, 11), type: type, label: label, help: '',
      required: false, placeholder: '',
      options: ['single_choice', 'multi_choice', 'dropdown'].indexOf(type) >= 0 ? ['Option 1', 'Option 2', 'Option 3'] : [],
      validation: type === 'rating' ? { max: 5 } : {}, logic: null, page: 1,
    };
  }

  function viewBuilder(id) {
    loadingPage('dashboard', 'Builder');
    loadForm(id).then(function (form) {
      function draw() {
        var palette = FIELD_TYPES.map(function (t) {
          return '<button type="button" data-add="' + t[0] + '">' + icon(fieldTypeIcon(t[0])) + t[1] + '</button>';
        }).join('');
        var fieldCards = form.fields.map(function (field, index) {
          var isChoice = ['single_choice', 'multi_choice', 'dropdown'].indexOf(field.type) >= 0;
          var isDisplay = ['section', 'statement'].indexOf(field.type) >= 0;
          var logicTargets = form.fields.filter(function (f) { return f.id !== field.id && ['section', 'statement'].indexOf(f.type) < 0; });
          return '<article class="card field-card" data-field="' + field.id + '">' +
            '<div class="row between"><span class="badge accent">' + icon(fieldTypeIcon(field.type)) + ' ' + fieldTypeLabel(field.type) + '</span>' +
            '<div class="tools">' +
            '<button type="button" data-move="-1" aria-label="Move up" title="Move up">' + icon('up') + '</button>' +
            '<button type="button" data-move="1" aria-label="Move down" title="Move down">' + icon('down') + '</button>' +
            '<button type="button" data-duplicate aria-label="Duplicate field" title="Duplicate">' + icon('copy') + '</button>' +
            '<button type="button" data-delete aria-label="Delete field" title="Delete">' + icon('trash') + '</button>' +
            '</div></div>' +
            '<div class="field" style="margin-top:14px"><label>Label</label>' +
            '<input class="input" data-prop="label" value="' + esc(field.label) + '"></div>' +
            '<div class="field"><label>Help text <span class="muted small">(optional)</span></label>' +
            '<input class="input" data-prop="help" value="' + esc(field.help || '') + '" placeholder="Shown under the label"></div>' +
            (isChoice
              ? '<div class="field"><label>Options <span class="muted small">(one per line)</span></label>' +
                '<textarea class="input" data-prop="options" style="min-height:90px">' + esc((field.options || []).join('\n')) + '</textarea></div>'
              : '') +
            '<div class="inline-3">' +
            (isDisplay ? '' : '<label class="check-row"><input type="checkbox" data-prop="required" ' + (field.required ? 'checked' : '') + '> Required</label>') +
            '<div class="field" style="margin:0"><label>Page</label><input class="input" type="number" min="1" max="20" data-prop="page" value="' + (field.page || 1) + '"></div>' +
            (field.type === 'rating'
              ? '<div class="field" style="margin:0"><label>Max stars</label><input class="input" type="number" min="3" max="10" data-prop="ratingMax" value="' + ((field.validation || {}).max || 5) + '"></div>'
              : '') +
            '</div>' +
            (isDisplay ? '' :
              '<details style="margin-top:10px"><summary class="muted" style="cursor:pointer;font-weight:650">Validation &amp; conditional logic</summary>' +
              '<div class="inline-3" style="margin-top:12px">' +
              '<div class="field"><label>Min value / length</label><input class="input" type="number" data-prop="vmin" value="' + esc((field.validation || {}).min != null ? field.validation.min : ((field.validation || {}).minLength != null ? field.validation.minLength : '')) + '"></div>' +
              '<div class="field"><label>Max value / length</label><input class="input" type="number" data-prop="vmax" value="' + esc((field.validation || {}).max != null && field.type !== 'rating' ? field.validation.max : ((field.validation || {}).maxLength != null ? field.validation.maxLength : '')) + '"></div>' +
              '<div class="field"><label>Pattern (regex)</label><input class="input mono" data-prop="vpattern" value="' + esc((field.validation || {}).pattern || '') + '" placeholder="^[A-Z].*"></div>' +
              '</div>' +
              '<div class="inline-3">' +
              '<div class="field"><label>Logic</label><select class="input" data-prop="logicAction">' +
              '<option value="">Always show</option>' +
              '<option value="show" ' + (field.logic && field.logic.action === 'show' ? 'selected' : '') + '>Show only when…</option>' +
              '<option value="hide" ' + (field.logic && field.logic.action === 'hide' ? 'selected' : '') + '>Hide when…</option></select></div>' +
              '<div class="field"><label>Field</label><select class="input" data-prop="logicField">' +
              logicTargets.map(function (f) {
                return '<option value="' + f.id + '" ' + (field.logic && field.logic.fieldId === f.id ? 'selected' : '') + '>' + esc(f.label) + '</option>';
              }).join('') + '</select></div>' +
              '<div class="field"><label>Condition</label><select class="input" data-prop="logicOperator">' +
              [['equals', 'equals'], ['not_equals', 'does not equal'], ['contains', 'contains'], ['is_set', 'is answered']].map(function (op) {
                return '<option value="' + op[0] + '" ' + (field.logic && field.logic.operator === op[0] ? 'selected' : '') + '>' + op[1] + '</option>';
              }).join('') + '</select></div></div>' +
              '<div class="field"><label>Value</label><input class="input" data-prop="logicValue" value="' + esc(field.logic ? field.logic.value : '') + '" placeholder="yes"></div>' +
              '</details>') +
            '</article>';
        }).join('');
        page('dashboard', formTabs(form, 'build') +
          '<div class="card" style="margin-bottom:18px">' +
          '<div class="field"><label for="form-title">Form title</label><input class="input" id="form-title" value="' + esc(form.title) + '"></div>' +
          '<div class="field" style="margin-bottom:0"><label for="form-desc">Description</label>' +
          '<textarea class="input" id="form-desc" style="min-height:76px">' + esc(form.description) + '</textarea></div></div>' +
          '<div class="builder-grid"><aside class="card palette"><h3>Add a field</h3><div class="palette-list">' + palette + '</div>' +
          '<p class="muted small">Tip: give fields different page numbers to build a multi-page form with a progress bar.</p></aside>' +
          '<section>' + (form.fields.length ? fieldCards
            : '<div class="card empty">' + icon('form') + '<h3>No fields yet</h3><p>Pick a field type on the left to start building.</p></div>') +
          '<div class="row" style="margin-top:8px"><button class="btn" id="save-form">' + icon('check') + 'Save changes</button>' +
          '<button class="btn secondary" id="toggle-publish">' + (form.status === 'published' ? 'Unpublish' : 'Publish form') + '</button>' +
          '<a class="btn ghost" href="#/f/' + form.slug + '" target="_blank" rel="noopener">' + icon('eye') + 'Preview public form</a></div>' +
          '</section></div>');
        bindBuilder();
      }
      function readFieldCard(card, field) {
        function val(prop) {
          var el = card.querySelector('[data-prop="' + prop + '"]');
          return el ? el.value : undefined;
        }
        field.label = val('label') || field.label;
        field.help = val('help') || '';
        var requiredEl = card.querySelector('[data-prop="required"]');
        if (requiredEl) field.required = requiredEl.checked;
        field.page = Math.max(1, Math.min(20, Number(val('page')) || 1));
        if (val('options') !== undefined) {
          field.options = val('options').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
        }
        field.validation = field.validation || {};
        if (field.type === 'rating' && val('ratingMax') !== undefined) field.validation.max = Number(val('ratingMax')) || 5;
        var vmin = val('vmin'); var vmax = val('vmax'); var vpattern = val('vpattern');
        if (vmin !== undefined) {
          delete field.validation.min; delete field.validation.minLength;
          if (vmin !== '') {
            if (field.type === 'number') field.validation.min = Number(vmin);
            else field.validation.minLength = Number(vmin);
          }
        }
        if (vmax !== undefined && field.type !== 'rating') {
          delete field.validation.max; delete field.validation.maxLength;
          if (vmax !== '') {
            if (field.type === 'number') field.validation.max = Number(vmax);
            else field.validation.maxLength = Number(vmax);
          }
        }
        if (vpattern !== undefined) {
          if (vpattern) field.validation.pattern = vpattern; else delete field.validation.pattern;
        }
        var action = val('logicAction');
        if (action) {
          field.logic = {
            action: action, fieldId: val('logicField'),
            operator: val('logicOperator') || 'equals', value: val('logicValue') || '',
          };
        } else if (action === '') field.logic = null;
      }
      function collect() {
        form.title = document.getElementById('form-title').value;
        form.description = document.getElementById('form-desc').value;
        document.querySelectorAll('[data-field]').forEach(function (card) {
          var field = form.fields.filter(function (f) { return f.id === card.dataset.field; })[0];
          if (field) readFieldCard(card, field);
        });
      }
      function bindBuilder() {
        document.querySelectorAll('[data-add]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            collect();
            form.fields.push(newField(btn.dataset.add));
            draw();
            window.scrollTo(0, document.body.scrollHeight);
          });
        });
        document.querySelectorAll('[data-field]').forEach(function (card) {
          var fieldId = card.dataset.field;
          var index = form.fields.findIndex(function (f) { return f.id === fieldId; });
          card.querySelectorAll('[data-move]').forEach(function (btn) {
            btn.addEventListener('click', function () {
              collect();
              var target = index + Number(btn.dataset.move);
              if (target < 0 || target >= form.fields.length) return;
              var moved = form.fields.splice(index, 1)[0];
              form.fields.splice(target, 0, moved);
              draw();
            });
          });
          var dup = card.querySelector('[data-duplicate]');
          if (dup) dup.addEventListener('click', function () {
            collect();
            var copy = JSON.parse(JSON.stringify(form.fields[index]));
            copy.id = 'fld_' + Math.random().toString(36).slice(2, 11);
            copy.label = copy.label + ' (copy)';
            form.fields.splice(index + 1, 0, copy);
            draw();
          });
          var del = card.querySelector('[data-delete]');
          if (del) del.addEventListener('click', function () {
            collect();
            form.fields.splice(index, 1);
            draw();
          });
        });
        document.getElementById('save-form').addEventListener('click', function () {
          collect();
          saveForm(form).then(function (saved) { form = saved; draw(); }).catch(function (err) { toast(err.message); });
        });
        document.getElementById('toggle-publish').addEventListener('click', function () {
          collect();
          form.status = form.status === 'published' ? 'draft' : 'published';
          saveForm(form).then(function (saved) {
            form = saved;
            toast(form.status === 'published' ? 'Form published: ' + publicUrl(form) : 'Form unpublished.');
            draw();
          }).catch(function (err) { toast(err.message); });
        });
      }
      draw();
    }).catch(handleAuthError);
  }

  function viewShare(id) {
    loadingPage('dashboard', 'Share');
    loadForm(id).then(function (form) {
      var url = publicUrl(form);
      var iframe = '<iframe src="' + url + '" style="width:100%;min-height:640px;border:0;border-radius:16px" title="' + esc(form.title) + '" loading="lazy"></iframe>';
      var script = '<script src="' + location.origin + '/embed/' + form.slug + '.js"><\/script>';
      page('dashboard', formTabs(form, 'share') +
        (form.status !== 'published'
          ? '<div class="alert info">This form is a ' + form.status + '. Publish it from the Builder before sharing the link.</div>' : '') +
        '<div class="grid cols-2">' +
        '<section class="card"><h3>Public link</h3><p class="muted small">Anyone with this link can respond. No account needed.</p>' +
        '<div class="code-block mono">' + esc(url) + '</div>' +
        '<div class="row" style="margin-top:12px"><button class="btn small" data-copy="' + esc(url) + '">' + icon('copy') + 'Copy link</button>' +
        '<a class="btn secondary small" href="#/f/' + form.slug + '" target="_blank" rel="noopener">Open form</a></div></section>' +
        '<section class="card"><h3>Slug</h3><p class="muted small">The short name used in the public link.</p>' +
        '<div class="field"><label for="slug">Slug</label><input class="input mono" id="slug" value="' + esc(form.slug) + '"></div>' +
        '<button class="btn small" id="save-slug">Save slug</button></section>' +
        '<section class="card"><h3>Embed with iframe</h3><p class="muted small">Paste into any website or LMS page.</p>' +
        '<div class="code-block mono">' + esc(iframe) + '</div>' +
        '<button class="btn small" style="margin-top:12px" data-copy="' + esc(iframe) + '">' + icon('copy') + 'Copy embed code</button></section>' +
        '<section class="card"><h3>Embed with script</h3><p class="muted small">One line; the iframe sizes itself to the container.' +
        (state.demo ? ' Script embeds need the self-hosted server.' : '') + '</p>' +
        '<div class="code-block mono">' + esc(script) + '</div>' +
        '<button class="btn small" style="margin-top:12px" data-copy="' + esc(script) + '">' + icon('copy') + 'Copy script tag</button></section>' +
        '</div>');
      document.querySelectorAll('[data-copy]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var text = btn.dataset.copy;
          if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { toast('Copied to clipboard.'); });
          else toast(text);
        });
      });
      document.getElementById('save-slug').addEventListener('click', function () {
        form.slug = document.getElementById('slug').value;
        saveForm(form).then(function (saved) { form = saved; viewShare(id); }).catch(function (err) { toast(err.message); });
      });
    }).catch(handleAuthError);
  }

  function viewResponses(id) {
    loadingPage('dashboard', 'Responses');
    var filter = 'inbox';
    var query = '';
    loadForm(id).then(function (form) {
      function draw() {
        api('GET', '/api/forms/' + id + '/responses?filter=' + filter + '&q=' + encodeURIComponent(query)).then(function (data) {
          var fieldById = {};
          form.fields.forEach(function (f) { fieldById[f.id] = f; });
          var items = data.responses.map(function (response) {
            var summary = Object.keys(response.answers).slice(0, 3).map(function (fieldId) {
              var value = response.answers[fieldId];
              return '<span class="muted small">' + esc(fieldById[fieldId] ? fieldById[fieldId].label : fieldId) + ':</span> ' +
                esc(Array.isArray(value) ? value.join(', ') : value);
            }).join(' · ');
            var detail = form.fields.filter(function (f) { return ['section', 'statement'].indexOf(f.type) < 0; }).map(function (f) {
              var value = response.answers[f.id];
              return '<tr><th style="width:38%">' + esc(f.label) + '</th><td>' +
                esc(value === undefined || value === '' ? '—' : (Array.isArray(value) ? value.join(', ') : value)) + '</td></tr>';
            }).join('');
            return '<article class="card response-item" style="margin-bottom:12px" data-response="' + response.id + '">' +
              '<div class="row between"><div><strong>' + esc(response.email || 'Anonymous response') + '</strong>' +
              '<div class="muted small">' + fmtDate(response.submittedAt) + '</div></div>' +
              '<div class="row">' +
              '<button class="icon-btn ' + (response.starred ? 'star-on' : '') + '" data-star aria-label="Star response" title="Star">' + icon('star') + '</button>' +
              '<button class="icon-btn" data-archive aria-label="' + (response.archived ? 'Unarchive' : 'Archive') + ' response" title="Archive">' + icon('archive') + '</button>' +
              '<button class="icon-btn" data-delete aria-label="Delete response" title="Delete">' + icon('trash') + '</button>' +
              '</div></div><p style="margin:10px 0 0">' + (summary || '<span class="muted">No answers recorded.</span>') + '</p>' +
              '<details style="margin-top:10px"><summary class="muted" style="cursor:pointer;font-weight:650">All answers</summary>' +
              '<div class="table-scroll"><table>' + detail + '</table></div></details></article>';
          }).join('');
          page('dashboard', formTabs(form, 'responses') +
            '<div class="row between"><nav class="tabs" style="margin:0" aria-label="Response filters">' +
            [['inbox', 'Inbox'], ['starred', 'Starred'], ['archived', 'Archived'], ['all', 'All']].map(function (f) {
              return '<button type="button" data-filter="' + f[0] + '" class="' + (filter === f[0] ? 'active' : '') + '">' + f[1] + '</button>';
            }).join('') + '</nav>' +
            '<div class="row"><input class="input" id="response-search" placeholder="Search responses…" value="' + esc(query) + '" style="width:220px;min-height:42px" aria-label="Search responses">' +
            '<button class="btn secondary small" id="export-csv">' + icon('download') + 'CSV</button>' +
            '<button class="btn secondary small" id="export-json">' + icon('download') + 'JSON</button></div></div>' +
            '<div style="margin-top:18px">' + (data.responses.length ? items
              : '<div class="card empty">' + icon('inbox') + '<h3>Nothing here</h3><p>' +
                (query ? 'No responses match your search.' : 'Responses will appear here as people submit the form.') + '</p></div>') + '</div>');
          document.querySelectorAll('[data-filter]').forEach(function (btn) {
            btn.addEventListener('click', function () { filter = btn.dataset.filter; draw(); });
          });
          var search = document.getElementById('response-search');
          var timer;
          search.addEventListener('input', function () {
            clearTimeout(timer);
            timer = setTimeout(function () { query = search.value; draw(); }, 350);
          });
          document.getElementById('export-csv').addEventListener('click', function () { exportResponses(form, 'csv'); });
          document.getElementById('export-json').addEventListener('click', function () { exportResponses(form, 'json'); });
          document.querySelectorAll('[data-response]').forEach(function (card) {
            var responseId = card.dataset.response;
            var current = data.responses.filter(function (r) { return r.id === responseId; })[0];
            card.querySelector('[data-star]').addEventListener('click', function () {
              api('PATCH', '/api/forms/' + id + '/responses/' + responseId, { starred: !current.starred }).then(draw);
            });
            card.querySelector('[data-archive]').addEventListener('click', function () {
              api('PATCH', '/api/forms/' + id + '/responses/' + responseId, { archived: !current.archived }).then(draw);
            });
            card.querySelector('[data-delete]').addEventListener('click', function () {
              if (!confirm('Delete this response permanently?')) return;
              api('DELETE', '/api/forms/' + id + '/responses/' + responseId).then(function () { toast('Response deleted.'); draw(); });
            });
          });
        }).catch(handleAuthError);
      }
      draw();
    }).catch(handleAuthError);
  }

  function viewAnalytics(id) {
    loadingPage('dashboard', 'Analytics');
    Promise.all([loadForm(id), api('GET', '/api/forms/' + id + '/analytics')]).then(function (results) {
      var form = results[0];
      var a = results[1].analytics;
      var maxDaily = Math.max.apply(null, a.daily.map(function (d) { return d.responses; }).concat([1]));
      var chart = a.daily.map(function (d) {
        var height = Math.max(3, Math.round(d.responses / maxDaily * 100));
        return '<div class="col" title="' + d.day + ': ' + d.responses + ' responses, ' + d.views + ' views">' +
          '<div class="col-bar" style="height:' + height + '%"></div><div class="col-label">' + d.day.slice(5) + '</div></div>';
      }).join('');
      var breakdown = a.fieldBreakdown.map(function (entry) {
        var body = '';
        if (entry.choices) {
          var max = Math.max.apply(null, entry.choices.map(function (c) { return c.count; }).concat([1]));
          body = entry.choices.map(function (choice) {
            return '<div class="row between" style="margin:8px 0"><span>' + esc(choice.label) + '</span>' +
              '<span class="row" style="gap:10px"><span class="bar-track"><span class="bar-fill" style="display:block;width:' +
              Math.round(choice.count / max * 100) + '%"></span></span><strong>' + choice.count + '</strong></span></div>';
          }).join('') || '<p class="muted small">No answers yet.</p>';
        } else if (entry.average !== undefined && entry.average !== null) {
          body = '<p>Average <strong>' + entry.average + '</strong> · min ' + entry.min + ' · max ' + entry.max + '</p>';
        } else {
          body = '<p class="muted small">' + entry.answered + ' answers collected. Open the Responses tab to read them.</p>';
        }
        return '<article class="card"><div class="row between"><h3>' + esc(entry.label) + '</h3>' +
          '<span class="badge accent">' + entry.answered + ' answered</span></div>' + body + '</article>';
      }).join('');
      page('dashboard', formTabs(form, 'analytics') +
        '<div class="grid cols-4">' +
        statCard(a.views, 'Views') + statCard(a.starts, 'Starts') +
        statCard(a.completions, 'Completions') + statCard(a.conversionRate + '%', 'View → response') +
        '</div>' +
        '<div class="grid cols-2" style="margin-top:16px">' +
        '<section class="card"><h3>Start rate</h3><p class="stat-num">' + a.startRate + '%</p><p class="muted small">of viewers begin the form</p></section>' +
        '<section class="card"><h3>Completion rate</h3><p class="stat-num">' + a.completionRate + '%</p><p class="muted small">of starters finish it</p></section></div>' +
        '<section class="card" style="margin-top:16px"><h3>Responses — last 14 days</h3><div class="chart" role="img" aria-label="Daily response chart">' + chart + '</div></section>' +
        '<h2>Per-field breakdown</h2><div class="grid cols-2">' + (breakdown || '<div class="card empty"><p>No fields yet.</p></div>') + '</div>');
    }).catch(handleAuthError);
  }

  function viewFormSettings(id) {
    loadingPage('dashboard', 'Form settings');
    loadForm(id).then(function (form) {
      var s = form.settings;
      page('dashboard', formTabs(form, 'settings') +
        '<div class="grid cols-2">' +
        '<section class="card"><h3>Theme</h3><p class="muted small">Accent color for the public form. Dark mode follows the visitor system setting.</p>' +
        '<div class="swatches" role="radiogroup" aria-label="Theme">' + THEMES.map(function (t) {
          return '<button type="button" class="swatch ' + (form.theme === t.key ? 'selected' : '') + '" data-theme-key="' + t.key +
            '" style="background:' + t.accent + '" title="' + t.name + '" aria-label="' + t.name + '"></button>';
        }).join('') + '</div><p class="muted small" id="theme-name">' + esc((THEMES.filter(function (t) { return t.key === form.theme; })[0] || THEMES[0]).name) + '</p></section>' +
        '<section class="card"><h3>Availability</h3>' +
        '<div class="field"><label for="status">Status</label><select class="input" id="status">' +
        ['draft', 'published', 'closed'].map(function (status) {
          return '<option value="' + status + '" ' + (form.status === status ? 'selected' : '') + '>' + status + '</option>';
        }).join('') + '</select></div>' +
        '<div class="field"><label for="close-at">Close date <span class="muted small">(optional)</span></label>' +
        '<input class="input" id="close-at" type="datetime-local" value="' + esc(s.closeAt ? String(s.closeAt).slice(0, 16) : '') + '"></div>' +
        '<div class="field"><label for="cap">Response cap <span class="muted small">(blank = unlimited)</span></label>' +
        '<input class="input" id="cap" type="number" min="1" value="' + esc(s.responseCap || '') + '"></div></section>' +
        '<section class="card"><h3>After submission</h3>' +
        '<div class="field"><label for="thanks">Thank-you message</label><textarea class="input" id="thanks" style="min-height:80px">' + esc(s.thankYouMessage) + '</textarea></div>' +
        '<div class="field"><label for="redirect">Redirect URL <span class="muted small">(optional, overrides message after 2s)</span></label>' +
        '<input class="input" id="redirect" type="url" placeholder="https://example.com/thanks" value="' + esc(s.redirectUrl || '') + '"></div></section>' +
        '<section class="card"><h3>Response rules</h3>' +
        '<label class="check-row"><input type="checkbox" id="collect-email" ' + (s.collectEmail ? 'checked' : '') + '> Collect respondent email</label>' +
        '<label class="check-row"><input type="checkbox" id="one-per-email" ' + (s.onePerEmail ? 'checked' : '') + '> One response per email</label>' +
        '<label class="check-row"><input type="checkbox" id="show-progress" ' + (s.showProgress ? 'checked' : '') + '> Show progress bar on multi-page forms</label>' +
        '<p class="muted small">Spam protection (honeypot, timing, rate limit) is always on.</p></section>' +
        '</div>' +
        '<div class="row" style="margin-top:18px"><button class="btn" id="save-settings">' + icon('check') + 'Save settings</button>' +
        '<button class="btn secondary" id="duplicate-form">' + icon('copy') + 'Duplicate form</button>' +
        '<button class="btn danger" id="delete-form">' + icon('trash') + 'Delete form</button></div>');
      document.querySelectorAll('[data-theme-key]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          form.theme = btn.dataset.themeKey;
          document.querySelectorAll('[data-theme-key]').forEach(function (b) { b.classList.toggle('selected', b === btn); });
          document.getElementById('theme-name').textContent = btn.title;
        });
      });
      document.getElementById('save-settings').addEventListener('click', function () {
        form.status = document.getElementById('status').value;
        form.settings = {
          closeAt: document.getElementById('close-at').value ? new Date(document.getElementById('close-at').value).toISOString() : null,
          responseCap: document.getElementById('cap').value ? Number(document.getElementById('cap').value) : null,
          thankYouMessage: document.getElementById('thanks').value,
          redirectUrl: document.getElementById('redirect').value,
          collectEmail: document.getElementById('collect-email').checked,
          onePerEmail: document.getElementById('one-per-email').checked,
          showProgress: document.getElementById('show-progress').checked,
        };
        saveForm(form).then(function (saved) { form = saved; viewFormSettings(id); }).catch(function (err) { toast(err.message); });
      });
      document.getElementById('duplicate-form').addEventListener('click', function () {
        api('POST', '/api/forms/' + id + '/duplicate').then(function (result) {
          toast('Form duplicated as a draft.');
          location.hash = '#/forms/' + result.form.id + '/build';
          render();
        }).catch(function (err) { toast(err.message); });
      });
      document.getElementById('delete-form').addEventListener('click', function () {
        if (!confirm('Delete "' + form.title + '" and all its responses? This cannot be undone.')) return;
        api('DELETE', '/api/forms/' + id).then(function () {
          toast('Form deleted.');
          location.hash = '#/dashboard';
          render();
        }).catch(function (err) { toast(err.message); });
      });
    }).catch(handleAuthError);
  }

  /* ---------- Integrations ---------- */
  function viewIntegrations() {
    loadingPage('integrations', 'Integrations');
    Promise.all([
      api('GET', '/api/webhooks'),
      api('GET', '/api/tokens').catch(function () { return { tokens: [] }; }),
      api('GET', '/api/forms'),
    ]).then(function (results) {
      var hooks = results[0].webhooks;
      var deliveries = results[0].deliveries;
      var tokens = results[1].tokens;
      var forms = results[2].forms;
      var formTitle = function (formId) {
        if (formId === '*') return 'All forms';
        var found = forms.filter(function (f) { return f.id === formId; })[0];
        return found ? found.title : formId;
      };
      page('integrations',
        '<h1>Integrations</h1><p class="lede">Webhooks push every submission to your systems in real time. API tokens let your code read forms and responses.</p>' +
        '<div class="grid cols-2">' +
        '<section class="card"><h3>' + icon('hook') + ' Webhooks</h3>' +
        '<form id="webhook-form"><div class="field"><label for="hook-url">Endpoint URL</label>' +
        '<input class="input mono" id="hook-url" type="url" required placeholder="https://example.com/hooks/formharbor"></div>' +
        '<div class="field"><label for="hook-form">Form</label><select class="input" id="hook-form">' +
        '<option value="*">All forms</option>' + forms.map(function (f) {
          return '<option value="' + f.id + '">' + esc(f.title) + '</option>';
        }).join('') + '</select></div>' +
        '<button class="btn small" type="submit">Add webhook</button></form>' +
        '<div style="margin-top:18px">' + (hooks.length ? hooks.map(function (hook) {
          return '<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--border)">' +
            '<div><div class="mono small" style="word-break:break-all">' + esc(hook.url) + '</div>' +
            '<div class="muted small">' + esc(formTitle(hook.formId)) + ' · ' + (hook.active ? 'active' : 'paused') + '</div></div>' +
            '<div class="row"><button class="btn secondary small" data-test-hook="' + hook.id + '">Test ping</button>' +
            '<button class="btn ghost small" data-toggle-hook="' + hook.id + '">' + (hook.active ? 'Pause' : 'Resume') + '</button>' +
            '<button class="icon-btn" data-delete-hook="' + hook.id + '" aria-label="Delete webhook">' + icon('trash') + '</button></div></div>';
        }).join('') : '<p class="muted">No webhooks yet.</p>') + '</div>' +
        '<h3 style="margin-top:22px">Recent deliveries</h3>' +
        (deliveries.length ? '<div class="table-scroll"><table><thead><tr><th>Event</th><th>Status</th><th>When</th></tr></thead><tbody>' +
          deliveries.slice(0, 10).map(function (d) {
            return '<tr><td class="mono small">' + esc(d.event) + '</td><td><span class="badge ' +
              (d.status === 'delivered' ? 'published' : 'closed') + '">' + esc(d.status) + (d.statusCode ? ' ' + d.statusCode : '') + '</span>' +
              (d.error ? '<div class="muted small">' + esc(d.error) + '</div>' : '') + '</td><td class="small">' + fmtDate(d.at) + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '<p class="muted small">No deliveries yet. Send a test ping.</p>') +
        '</section>' +
        '<section class="card"><h3>' + icon('key') + ' API tokens</h3>' +
        '<p class="muted small">Use as <code>Authorization: Bearer fh_…</code> against <code>/api/v1/forms</code> and <code>/api/v1/forms/:id/responses</code>. Tokens are shown once and stored hashed.</p>' +
        '<div id="new-token"></div>' +
        '<form id="token-form"><div class="field"><label for="token-name">Token name</label>' +
        '<input class="input" id="token-name" placeholder="Reporting script"></div>' +
        '<button class="btn small" type="submit">Create token</button></form>' +
        '<div style="margin-top:18px">' + (tokens.length ? tokens.map(function (token) {
          return '<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--border)">' +
            '<div><strong>' + esc(token.name) + '</strong><div class="muted small mono">' + esc(token.prefix) + '… · created ' + fmtDate(token.createdAt) +
            (token.lastUsedAt ? ' · last used ' + fmtDate(token.lastUsedAt) : '') + '</div></div>' +
            '<button class="icon-btn" data-delete-token="' + token.id + '" aria-label="Revoke token">' + icon('trash') + '</button></div>';
        }).join('') : '<p class="muted">No tokens yet.</p>') + '</div></section></div>');
      document.getElementById('webhook-form').addEventListener('submit', function (event) {
        event.preventDefault();
        api('POST', '/api/webhooks', {
          url: document.getElementById('hook-url').value,
          formId: document.getElementById('hook-form').value,
        }).then(function () { toast('Webhook added.'); viewIntegrations(); })
          .catch(function (err) { toast(err.message); });
      });
      document.querySelectorAll('[data-test-hook]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          btn.disabled = true;
          api('POST', '/api/webhooks/' + btn.dataset.testHook + '/test').then(function (data) {
            toast('Test ping: ' + (data.delivery ? data.delivery.status : 'sent'));
            viewIntegrations();
          }).catch(function (err) { toast(err.message); btn.disabled = false; });
        });
      });
      document.querySelectorAll('[data-toggle-hook]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var hook = hooks.filter(function (h) { return h.id === btn.dataset.toggleHook; })[0];
          api('PATCH', '/api/webhooks/' + hook.id, { active: !hook.active }).then(viewIntegrations);
        });
      });
      document.querySelectorAll('[data-delete-hook]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          api('DELETE', '/api/webhooks/' + btn.dataset.deleteHook).then(viewIntegrations);
        });
      });
      document.getElementById('token-form').addEventListener('submit', function (event) {
        event.preventDefault();
        api('POST', '/api/tokens', { name: document.getElementById('token-name').value }).then(function (data) {
          document.getElementById('new-token').innerHTML =
            '<div class="alert ok">Copy your token now — it will not be shown again.</div>' +
            '<div class="code-block mono" style="margin-bottom:14px">' + esc(data.plainToken) + '</div>';
          toast('Token created.');
        }).catch(function (err) { toast(err.message); });
      });
      document.querySelectorAll('[data-delete-token]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          api('DELETE', '/api/tokens/' + btn.dataset.deleteToken).then(viewIntegrations);
        });
      });
    }).catch(handleAuthError);
  }

  /* ---------- Workspace settings ---------- */
  function viewSettings() {
    loadingPage('settings', 'Settings');
    var isOwner = state.user && state.user.role === 'owner';
    Promise.all([
      isOwner ? api('GET', '/api/users') : Promise.resolve({ users: [] }),
      isOwner ? api('GET', '/api/audit') : Promise.resolve({ audit: [] }),
    ]).then(function (results) {
      var users = results[0].users;
      var audit = results[1].audit;
      page('settings',
        '<h1>Workspace settings</h1><p class="lede">Team roles, backups and the audit trail for this FormHarbor instance.</p>' +
        '<div class="grid cols-2">' +
        '<section class="card"><h3>' + icon('users') + ' Team</h3>' +
        (isOwner
          ? '<div class="table-scroll"><table><thead><tr><th>Member</th><th>Role</th><th></th></tr></thead><tbody>' +
            users.map(function (member) {
              return '<tr><td><strong>' + esc(member.name) + '</strong><div class="muted small">' + esc(member.email) + '</div></td>' +
                '<td><select class="input" data-role-for="' + member.id + '" style="min-height:40px;width:130px">' +
                ['owner', 'editor', 'viewer'].map(function (role) {
                  return '<option value="' + role + '" ' + (member.role === role ? 'selected' : '') + '>' + role + '</option>';
                }).join('') + '</select></td>' +
                '<td>' + (member.id === state.user.id ? '<span class="muted small">you</span>'
                  : '<button class="icon-btn" data-delete-user="' + member.id + '" aria-label="Remove member">' + icon('trash') + '</button>') + '</td></tr>';
            }).join('') + '</tbody></table></div>' +
            '<form id="user-form" style="margin-top:18px"><h3>Add a member</h3>' +
            '<div class="inline-2"><div class="field"><label for="member-name">Name</label><input class="input" id="member-name"></div>' +
            '<div class="field"><label for="member-email">Email</label><input class="input" id="member-email" type="email" required></div></div>' +
            '<div class="inline-2"><div class="field"><label for="member-password">Temporary password</label><input class="input" id="member-password" type="text" required placeholder="At least 8 characters"></div>' +
            '<div class="field"><label for="member-role">Role</label><select class="input" id="member-role">' +
            '<option value="editor">editor — build and manage forms</option><option value="viewer">viewer — read only</option>' +
            '<option value="owner">owner — full control</option></select></div></div>' +
            '<button class="btn small" type="submit">Add member</button></form>'
          : '<p class="muted">Only owners can manage the team. Your role is <strong>' + esc(state.user.role) + '</strong>.</p>') +
        '</section>' +
        '<section class="card"><h3>' + icon('shield') + ' Backup &amp; restore</h3>' +
        '<p class="muted small">One JSON file holds the whole workspace: users, forms, responses, webhooks and tokens (sessions excluded). Keep a copy somewhere safe.</p>' +
        '<div class="row"><button class="btn small" id="download-backup">' + icon('download') + 'Download backup</button>' +
        '<label class="btn secondary small" for="restore-file" style="cursor:pointer">Restore from file</label>' +
        '<input type="file" id="restore-file" accept="application/json" class="honeypot" aria-label="Restore backup file"></div>' +
        (state.demo ? '<div class="row" style="margin-top:14px"><button class="btn ghost small" id="reset-demo">Reset demo data</button></div>' : '') +
        '<h3 style="margin-top:24px">Audit log</h3>' +
        (isOwner && audit.length
          ? '<div class="table-scroll"><table><thead><tr><th>When</th><th>Who</th><th>Action</th></tr></thead><tbody>' +
            audit.slice(0, 15).map(function (entry) {
              return '<tr><td class="small">' + fmtDate(entry.at) + '</td><td class="small">' + esc(entry.actor) + '</td>' +
                '<td class="small"><code>' + esc(entry.action) + '</code> ' + esc(entry.detail) + '</td></tr>';
            }).join('') + '</tbody></table></div>'
          : '<p class="muted small">' + (isOwner ? 'No activity recorded yet.' : 'The audit log is visible to owners.') + '</p>') +
        '</section></div>');
      if (isOwner) {
        document.querySelectorAll('[data-role-for]').forEach(function (select) {
          select.addEventListener('change', function () {
            api('PATCH', '/api/users/' + select.dataset.roleFor, { role: select.value })
              .then(function () { toast('Role updated.'); })
              .catch(function (err) { toast(err.message); viewSettings(); });
          });
        });
        document.querySelectorAll('[data-delete-user]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            if (!confirm('Remove this member?')) return;
            api('DELETE', '/api/users/' + btn.dataset.deleteUser).then(viewSettings);
          });
        });
        document.getElementById('user-form').addEventListener('submit', function (event) {
          event.preventDefault();
          api('POST', '/api/users', {
            name: document.getElementById('member-name').value,
            email: document.getElementById('member-email').value,
            password: document.getElementById('member-password').value,
            role: document.getElementById('member-role').value,
          }).then(function () { toast('Member added.'); viewSettings(); })
            .catch(function (err) { toast(err.message); });
        });
      }
      document.getElementById('download-backup').addEventListener('click', function () {
        if (state.demo) { download('formharbor-backup.json', state.engine.backup(), 'application/json'); return; }
        window.location.href = '/api/backup';
      });
      document.getElementById('restore-file').addEventListener('change', function (event) {
        var file = event.target.files[0];
        if (!file) return;
        if (!confirm('Restore replaces the current workspace. Continue?')) return;
        file.text().then(function (text) {
          return api('POST', '/api/restore', JSON.parse(text));
        }).then(function () { toast('Workspace restored.'); location.hash = '#/dashboard'; render(); })
          .catch(function (err) { toast(err.message); });
      });
      var reset = document.getElementById('reset-demo');
      if (reset) reset.addEventListener('click', function () {
        state.engine.reset();
        state.user = null;
        toast('Demo data reset.');
        location.hash = '#/login';
        render();
      });
    }).catch(handleAuthError);
  }

  /* ---------- Public form ---------- */
  function logicVisible(field, answers) {
    var logic = field.logic;
    if (!logic) return true;
    var raw = answers[logic.fieldId];
    var value = Array.isArray(raw) ? raw.join(', ') : String(raw == null ? '' : raw);
    var matched;
    if (logic.operator === 'equals') matched = value.trim().toLowerCase() === String(logic.value).trim().toLowerCase();
    else if (logic.operator === 'not_equals') matched = value.trim().toLowerCase() !== String(logic.value).trim().toLowerCase();
    else if (logic.operator === 'contains') matched = value.toLowerCase().indexOf(String(logic.value).toLowerCase()) >= 0;
    else if (logic.operator === 'is_set') matched = value.trim().length > 0;
    else matched = true;
    return logic.action === 'hide' ? !matched : matched;
  }
  function renderPublicField(field, answers, errors) {
    var value = answers[field.id];
    var error = errors[field.id] ? '<div class="field-error" role="alert">' + esc(errors[field.id]) + '</div>' : '';
    if (field.type === 'section') {
      return '<div class="section-title">' + esc(field.label) + '</div>' +
        (field.help ? '<p class="muted">' + esc(field.help) + '</p>' : '');
    }
    if (field.type === 'statement') {
      return '<div class="statement"><strong>' + esc(field.label) + '</strong>' +
        (field.help ? '<p style="margin:6px 0 0">' + esc(field.help) + '</p>' : '') + '</div>';
    }
    var label = '<label for="f-' + field.id + '">' + esc(field.label) +
      (field.required ? ' <span class="req" aria-hidden="true">*</span>' : '') + '</label>' +
      (field.help ? '<p class="help">' + esc(field.help) + '</p>' : '');
    var control = '';
    var invalid = errors[field.id] ? ' invalid' : '';
    if (field.type === 'long_text') {
      control = '<textarea class="input' + invalid + '" id="f-' + field.id + '" data-answer="' + field.id + '" placeholder="' + esc(field.placeholder || '') + '">' + esc(value || '') + '</textarea>';
    } else if (field.type === 'single_choice' || field.type === 'multi_choice') {
      var multi = field.type === 'multi_choice';
      control = '<div class="choice-list" role="' + (multi ? 'group' : 'radiogroup') + '" aria-label="' + esc(field.label) + '">' +
        (field.options || []).map(function (option) {
          var selected = multi ? (Array.isArray(value) && value.indexOf(option) >= 0) : value === option;
          return '<label class="choice ' + (selected ? 'selected' : '') + '">' +
            '<input type="' + (multi ? 'checkbox' : 'radio') + '" name="f-' + field.id + '" value="' + esc(option) + '"' +
            (selected ? ' checked' : '') + ' data-choice="' + field.id + '">' + esc(option) + '</label>';
        }).join('') + '</div>';
    } else if (field.type === 'dropdown') {
      control = '<select class="input' + invalid + '" id="f-' + field.id + '" data-answer="' + field.id + '">' +
        '<option value="">Choose…</option>' + (field.options || []).map(function (option) {
          return '<option value="' + esc(option) + '"' + (value === option ? ' selected' : '') + '>' + esc(option) + '</option>';
        }).join('') + '</select>';
    } else if (field.type === 'rating') {
      var max = (field.validation || {}).max || 5;
      control = '<div class="stars" role="radiogroup" aria-label="' + esc(field.label) + '">' +
        Array.from({ length: max }, function (_, i) {
          var n = i + 1;
          return '<button type="button" data-rating="' + field.id + '" data-value="' + n + '" class="' +
            (Number(value) >= n ? 'on' : '') + '" aria-label="' + n + ' of ' + max + '">' + icon('star') + '</button>';
        }).join('') + '</div>';
    } else if (field.type === 'yes_no') {
      control = '<div class="yesno"><button type="button" data-yesno="' + field.id + '" data-value="yes" class="' +
        (value === 'yes' ? 'selected' : '') + '">Yes</button>' +
        '<button type="button" data-yesno="' + field.id + '" data-value="no" class="' +
        (value === 'no' ? 'selected' : '') + '">No</button></div>';
    } else {
      var inputType = { email: 'email', phone: 'tel', number: 'number', date: 'date', url: 'url' }[field.type] || 'text';
      control = '<input class="input' + invalid + '" id="f-' + field.id + '" type="' + inputType + '" data-answer="' + field.id +
        '" value="' + esc(value == null ? '' : value) + '" placeholder="' + esc(field.placeholder || '') + '">';
    }
    return '<div class="field">' + label + control + error + '</div>';
  }
  function viewPublicForm(slug) {
    app.innerHTML = '<main class="narrow" id="main"><div class="card" style="margin-top:48px"><div class="skeleton" style="height:180px"></div></div></main>';
    api('GET', '/api/public/forms/' + encodeURIComponent(slug)).then(function (data) {
      var form = data.form;
      applyAccent(form.theme);
      var answers = {};
      var errors = {};
      var startedAt = Date.now();
      var started = false;
      var pages = [];
      form.fields.forEach(function (f) { if (pages.indexOf(f.page || 1) < 0) pages.push(f.page || 1); });
      pages.sort(function (a, b) { return a - b; });
      if (!pages.length) pages = [1];
      var pageIndex = 0;
      function draw(submitted) {
        var progress = form.settings.showProgress && pages.length > 1
          ? '<div class="progress" role="progressbar" aria-valuenow="' + (pageIndex + 1) + '" aria-valuemax="' + pages.length + '">' +
            '<div style="width:' + Math.round((pageIndex + 1) / pages.length * 100) + '%"></div></div>' +
            '<p class="muted small">Page ' + (pageIndex + 1) + ' of ' + pages.length + '</p>'
          : '';
        var body;
        if (submitted) {
          body = '<div style="text-align:center;padding:24px 0"><div class="success-mark">' + icon('check') + '</div>' +
            '<h2 style="margin-top:0">Response recorded</h2><p class="muted">' + esc(submitted.thankYouMessage) + '</p>' +
            (submitted.redirectUrl ? '<p class="muted small">Redirecting you in a moment…</p>' : '') + '</div>';
        } else if (!data.availability.open) {
          body = '<div class="alert error" role="alert">' + esc(data.availability.reason) + '</div>' +
            '<p class="muted">If you think this is a mistake, contact the form organizer.</p>';
        } else {
          var visible = form.fields.filter(function (f) {
            return (f.page || 1) === pages[pageIndex] && logicVisible(f, answers);
          });
          body = progress + '<form id="public-form" novalidate>' +
            visible.map(function (f) { return renderPublicField(f, answers, errors); }).join('') +
            (pageIndex === pages.length - 1 && (form.settings.collectEmail || form.settings.onePerEmail)
              ? '<div class="field"><label for="respondent-email">Your email <span class="req">*</span></label>' +
                '<p class="help">' + (form.settings.onePerEmail ? 'One response per email address.' : 'So the organizer can follow up.') + '</p>' +
                '<input class="input' + (errors._email ? ' invalid' : '') + '" id="respondent-email" type="email" value="' + esc(answers._email || '') + '">' +
                (errors._email ? '<div class="field-error" role="alert">' + esc(errors._email) + '</div>' : '') + '</div>'
              : '') +
            '<input class="honeypot" type="text" name="website" id="honeypot" tabindex="-1" autocomplete="off" aria-hidden="true">' +
            '<div id="submit-error"></div>' +
            '<div class="row between" style="margin-top:8px">' +
            (pageIndex > 0 ? '<button type="button" class="btn secondary" id="prev-page">Back</button>' : '<span></span>') +
            (pageIndex < pages.length - 1
              ? '<button type="button" class="btn" id="next-page">Continue</button>'
              : '<button type="submit" class="btn" id="submit-btn">Submit response</button>') +
            '</div></form>';
        }
        app.innerHTML = '<div class="public-shell">' +
          '<div class="public-hero"><h1>' + esc(form.title) + '</h1>' +
          (form.description ? '<p>' + esc(form.description) + '</p>' : '') + '</div>' +
          '<main class="card public-card" id="main">' + body + '</main>' +
          '<p class="powered">Powered by <a href="#/">FormHarbor</a> — self-hosted, no trackers' +
          (state.demo ? ' · demo mode' : '') + '</p></div>';
        if (submitted || !data.availability.open) return;
        bindPublic();
      }
      function collect() {
        document.querySelectorAll('[data-answer]').forEach(function (el) {
          answers[el.dataset.answer] = el.value;
        });
        var emailEl = document.getElementById('respondent-email');
        if (emailEl) answers._email = emailEl.value;
      }
      function markStarted() {
        if (started) return;
        started = true;
        api('POST', '/api/public/forms/' + encodeURIComponent(slug) + '/start', {}).catch(function () {});
      }
      function bindPublic() {
        document.querySelectorAll('[data-choice]').forEach(function (input) {
          input.addEventListener('change', function () {
            markStarted();
            var fieldId = input.dataset.choice;
            var field = form.fields.filter(function (f) { return f.id === fieldId; })[0];
            if (field.type === 'multi_choice') {
              var current = Array.isArray(answers[fieldId]) ? answers[fieldId].slice() : [];
              if (input.checked && current.indexOf(input.value) < 0) current.push(input.value);
              if (!input.checked) current = current.filter(function (v) { return v !== input.value; });
              answers[fieldId] = current;
            } else answers[fieldId] = input.value;
            collect();
            draw();
          });
        });
        document.querySelectorAll('[data-rating]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            markStarted();
            answers[btn.dataset.rating] = Number(btn.dataset.value);
            collect();
            draw();
          });
        });
        document.querySelectorAll('[data-yesno]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            markStarted();
            answers[btn.dataset.yesno] = btn.dataset.value;
            collect();
            draw();
          });
        });
        document.querySelectorAll('[data-answer]').forEach(function (el) {
          el.addEventListener('input', markStarted);
          el.addEventListener('change', function () {
            answers[el.dataset.answer] = el.value;
            var hasLogic = form.fields.some(function (f) { return f.logic && f.logic.fieldId === el.dataset.answer; });
            if (hasLogic) { collect(); draw(); }
          });
        });
        var prev = document.getElementById('prev-page');
        if (prev) prev.addEventListener('click', function () { collect(); pageIndex--; errors = {}; draw(); });
        var next = document.getElementById('next-page');
        if (next) next.addEventListener('click', function () { collect(); pageIndex++; errors = {}; draw(); window.scrollTo(0, 0); });
        var formEl = document.getElementById('public-form');
        if (formEl) formEl.addEventListener('submit', function (event) {
          event.preventDefault();
          collect();
          var btn = document.getElementById('submit-btn');
          btn.disabled = true;
          btn.textContent = 'Submitting…';
          api('POST', '/api/public/forms/' + encodeURIComponent(slug) + '/submit', {
            answers: answers,
            email: answers._email || '',
            website: document.getElementById('honeypot').value,
            startedAt: startedAt,
          }).then(function (result) {
            draw(result);
            if (result.redirectUrl) setTimeout(function () { window.location.href = result.redirectUrl; }, 2200);
          }).catch(function (err) {
            errors = err.fieldErrors || {};
            if (Object.keys(errors).length) {
              var firstErrorField = form.fields.filter(function (f) { return errors[f.id]; })[0];
              if (firstErrorField) pageIndex = Math.max(0, pages.indexOf(firstErrorField.page || 1));
              draw();
              toast('Please fix the highlighted fields.');
            } else {
              btn.disabled = false;
              btn.textContent = 'Submit response';
              document.getElementById('submit-error').innerHTML = errorBox(err.message);
            }
          });
        });
      }
      draw();
    }).catch(function (err) {
      resetAccent();
      app.innerHTML = '<main class="narrow" id="main"><div class="card empty" style="margin-top:48px">' + icon('form') +
        '<h3>Form not found</h3><p>' + esc(err.message) + '</p><a class="btn" href="#/">Go to FormHarbor</a></div></main>';
    });
  }

  /* ---------- Router ---------- */
  function render() {
    var hash = location.hash || '#/';
    var path = hash.replace(/^#/, '');
    var parts = path.split('/').filter(Boolean);
    if (parts[0] === 'f' && parts[1]) return viewPublicForm(parts[1]);
    if (!parts.length) return state.user ? viewDashboard() : viewLanding();
    if (parts[0] === 'login') return state.user ? viewDashboard() : viewAuth('login');
    if (parts[0] === 'register') return state.user ? viewDashboard() : viewAuth('register');
    if (!state.user) { location.hash = '#/login'; return viewAuth('login'); }
    if (parts[0] === 'dashboard') return viewDashboard();
    if (parts[0] === 'templates') return viewTemplates();
    if (parts[0] === 'integrations') return viewIntegrations();
    if (parts[0] === 'settings') return viewSettings();
    if (parts[0] === 'forms' && parts[1]) {
      var tab = parts[2] || 'build';
      if (tab === 'share') return viewShare(parts[1]);
      if (tab === 'responses') return viewResponses(parts[1]);
      if (tab === 'analytics') return viewAnalytics(parts[1]);
      if (tab === 'settings') return viewFormSettings(parts[1]);
      return viewBuilder(parts[1]);
    }
    return viewDashboard();
  }
  window.addEventListener('hashchange', render);

  function boot() {
    var params = new URLSearchParams(location.search);
    var forceDemo = params.get('demo') === '1' || location.hostname.endsWith('github.io');
    function startDemo() {
      state.demo = true;
      state.engine = window.FormHarborDemo.createEngine();
      return state.engine.request('GET', '/api/auth/me').then(function (data) {
        state.user = data.user;
      }).catch(function () { state.user = null; }).then(render);
    }
    if (forceDemo) { startDemo(); return; }
    fetch('/api/health', { credentials: 'same-origin' }).then(function (res) {
      if (!res.ok) throw new Error('no api');
      return api('GET', '/api/auth/me').then(function (data) { state.user = data.user; })
        .catch(function () { state.user = null; });
    }).then(render).catch(function () { startDemo(); });
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    }
  }
  boot();
})();
