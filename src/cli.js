#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { Store, seedDemo } = require('./store');
const { createServer } = require('./server');
const { responsesToCsv } = require('./core');

const dataFile = process.env.FORMHARBOR_DATA || path.join(__dirname, '..', 'data', 'formharbor.json');
const [command, ...args] = process.argv.slice(2);

function usage() {
  console.log(`FormHarbor CLI

Usage:
  formharbor serve [--port 4330]     Start the web app and API
  formharbor seed [--force]          Create the demo workspace (demo@formharbor.local / demo1234)
  formharbor backup <file.json>      Export a full workspace backup
  formharbor restore <file.json>     Restore a workspace backup
  formharbor export <slug> [csv|json] Print responses for a form
  formharbor forms                   List forms with response counts
  formharbor demo                    Serve with the demo workspace seeded

Environment:
  PORT              HTTP port (default 4330)
  FORMHARBOR_DATA   Path to the JSON data file`);
}

switch (command) {
  case 'serve': {
    const portIdx = args.indexOf('--port');
    const port = portIdx >= 0 ? Number(args[portIdx + 1]) : Number(process.env.PORT || 4330);
    createServer({ dataFile }).listen(port, () => console.log(`FormHarbor listening on http://localhost:${port}`));
    break;
  }
  case 'demo': {
    const port = Number(process.env.PORT || 4330);
    createServer({ dataFile, seed: true }).listen(port, () => {
      console.log(`FormHarbor demo on http://localhost:${port}  (demo@formharbor.local / demo1234)`);
    });
    break;
  }
  case 'seed': {
    const store = new Store(dataFile);
    const result = seedDemo(store, { force: args.includes('--force') });
    if (!result) console.log('Workspace already has accounts. Use --force to reseed (this wipes current data).');
    else console.log(`Seeded demo workspace: ${result.forms.length} forms. Sign in as demo@formharbor.local / demo1234`);
    break;
  }
  case 'backup': {
    if (!args[0]) { console.error('Give a target file: formharbor backup <file.json>'); process.exitCode = 1; break; }
    const store = new Store(dataFile);
    const { sessions, ...rest } = store.db;
    fs.writeFileSync(args[0], JSON.stringify({ app: 'formharbor', exportedAt: new Date().toISOString(), db: rest }, null, 2));
    console.log(`Backup written to ${args[0]} (${store.db.forms.length} forms, ${store.db.responses.length} responses)`);
    break;
  }
  case 'restore': {
    if (!args[0] || !fs.existsSync(args[0])) { console.error('Give an existing backup file: formharbor restore <file.json>'); process.exitCode = 1; break; }
    const parsed = JSON.parse(fs.readFileSync(args[0], 'utf8'));
    const incoming = parsed.db || parsed;
    if (!Array.isArray(incoming.forms) || !Array.isArray(incoming.users)) {
      console.error('That file does not look like a FormHarbor backup.');
      process.exitCode = 1;
      break;
    }
    const store = new Store(dataFile);
    store.db = Object.assign(store.db, incoming, { sessions: [] });
    store.save();
    console.log(`Restored ${store.db.forms.length} forms and ${store.db.responses.length} responses.`);
    break;
  }
  case 'export': {
    const store = new Store(dataFile);
    const form = store.formBySlug(args[0] || '');
    if (!form) { console.error(`No form with slug "${args[0]}". Run: formharbor forms`); process.exitCode = 1; break; }
    const responses = store.responsesFor(form.id);
    if ((args[1] || 'csv') === 'json') console.log(JSON.stringify({ form: form.slug, responses }, null, 2));
    else process.stdout.write(responsesToCsv(form, responses));
    break;
  }
  case 'forms': {
    const store = new Store(dataFile);
    if (!store.db.forms.length) console.log('No forms yet.');
    for (const form of store.db.forms) {
      console.log(`${form.slug.padEnd(28)} ${form.status.padEnd(10)} ${String(store.responsesFor(form.id).length).padStart(5)} responses  ${form.title}`);
    }
    break;
  }
  default:
    usage();
    if (command && command !== 'help' && command !== '--help') process.exitCode = 1;
}
