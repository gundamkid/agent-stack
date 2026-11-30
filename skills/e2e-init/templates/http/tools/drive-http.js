// HTTP/GraphQL driver CLI for PROFILE=http: lets an agent call the running API step by step and
// capture evidence. Zero dependencies; needs Node 18+ (global fetch).
// Called through `tools/run.sh drive <command> [args]`; `run.sh drive help` lists the commands.
// Every command prints one JSON line on stdout. Exit 0 ok, 1 an expectation failed, 2 environment or usage.
const fs = require('fs');
const path = require('path');

const E2E_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(E2E_DIR, 'reports', 'drive');
const BASE_URL = process.env.E2E_BASE_URL || '';
const ALLOW_WRITES = process.env.E2E_ALLOW_WRITES === '1';
const AUTH_ENV = process.env.E2E_AUTH_ENV || '';
const GQL_PATH = process.env.E2E_GQL_PATH || '/graphql';
const MAX_BODY = 2000;
const TIMEOUT_MS = 30000;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const HELP = `usage: run.sh drive <command> [args] [flags]

Commands
  get <path|url>                       GET; the origin must be BASE_URL's
  head <path|url>                      HEAD
  gql <query|@file> [--vars <json>]    GraphQL query over POST to GQL_PATH (mutation/subscription refused unless ALLOW_WRITES=1)
  request <METHOD> <path> [json]       any other method; refused unless ALLOW_WRITES=1 (GET, HEAD, OPTIONS always allowed)

Flags (repeatable where it makes sense)
  --status <n>        require exactly this status (default: any status below 400)
  --has <path>        JSON body value at <path> exists and is not null
  --eq <path>=<v>     value at <path> equals <v> (strings compared as text, other values as JSON)
  --len <path>=<n>    array or string at <path> has exactly n items
  --min-len <path>=<n>  array or string at <path> has at least n items
  --allow-errors      gql: do not fail when the response carries an "errors" array
  --header <k:v>      extra request header (not for secrets; auth comes from AUTH_ENV)
  --path <path>       gql: endpoint path instead of GQL_PATH
  --save <name>       write the full response body to reports/drive/<name>.json (or .txt)

Paths in --has/--eq/--len look like data.games[0].name or data.games.length.
Auth: if AUTH_ENV names an environment variable, its value is sent as the Authorization header and never printed.`;

function out(obj, code = 0) {
  process.stdout.write(JSON.stringify(obj) + '\n');
  process.exit(code);
}
function envFail(msg) { out({ ok: false, env: true, error: msg }, 2); }

function parseArgs(argv) {
  const pos = [];
  const flags = { has: [], eq: [], len: [], minLen: [], header: [] };
  const takesValue = new Set(['status', 'has', 'eq', 'len', 'min-len', 'header', 'path', 'save', 'vars']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { pos.push(a); continue; }
    const name = a.slice(2);
    if (name === 'allow-errors') { flags.allowErrors = true; continue; }
    if (!takesValue.has(name)) envFail(`unknown flag ${a}; run 'run.sh drive help'`);
    const val = argv[++i];
    if (val === undefined) envFail(`flag ${a} needs a value`);
    if (name === 'has') flags.has.push(val);
    else if (name === 'eq') flags.eq.push(val);
    else if (name === 'len') flags.len.push(val);
    else if (name === 'min-len') flags.minLen.push(val);
    else if (name === 'header') flags.header.push(val);
    else flags[name] = val;
  }
  return { pos, flags };
}

function resolveUrl(target) {
  if (!BASE_URL) envFail('E2E_BASE_URL is not set (BASE_URL in tools/config.sh)');
  let u;
  try { u = new URL(target, BASE_URL); } catch { envFail(`bad url or path: ${target}`); }
  if (u.origin !== new URL(BASE_URL).origin) {
    envFail(`refusing origin ${u.origin}: drive only talks to ${new URL(BASE_URL).origin} (BASE_URL)`);
  }
  return u;
}

// Remove strings and comments so a keyword inside a string literal is not mistaken for an operation.
function stripGraphql(doc) {
  return doc.replace(/"""[\s\S]*?"""/g, '""').replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/#[^\n]*/g, '');
}
function hasWriteOperation(doc) {
  return /(^|[\s}])(mutation|subscription)\s*[\w({@]/.test(stripGraphql(doc));
}

function getPath(obj, p) {
  const tokens = [];
  p.replace(/\[(\d+)\]|([^.[\]]+)/g, (_, idx, key) => { tokens.push(idx !== undefined ? Number(idx) : key); return ''; });
  let cur = obj;
  for (const t of tokens) {
    if (cur === null || cur === undefined) return undefined;
    if (t === 'length' && (Array.isArray(cur) || typeof cur === 'string')) { cur = cur.length; continue; }
    cur = cur[t];
  }
  return cur;
}
const asText = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
const lengthOf = (v) => (Array.isArray(v) || typeof v === 'string' ? v.length : undefined);

function splitPair(s, flag) {
  const i = s.indexOf('=');
  if (i < 1) envFail(`${flag} needs <path>=<value>, got ${s}`);
  return [s.slice(0, i), s.slice(i + 1)];
}

function check(flags, status, json, isGql) {
  const failed = [];
  if (flags.status !== undefined) {
    if (String(status) !== String(flags.status)) failed.push(`status ${status}, expected ${flags.status}`);
  } else if (status >= 400) {
    failed.push(`status ${status} (use --status ${status} to assert an error response)`);
  }
  const body = json === undefined ? undefined : json;
  for (const p of flags.has) {
    const v = getPath(body, p);
    if (v === undefined || v === null) failed.push(`${p} is missing or null`);
  }
  for (const e of flags.eq) {
    const [p, want] = splitPair(e, '--eq');
    const v = getPath(body, p);
    if (v === undefined || asText(v) !== want) failed.push(`${p} = ${v === undefined ? 'undefined' : asText(v)}, expected ${want}`);
  }
  for (const e of flags.len) {
    const [p, want] = splitPair(e, '--len');
    const n = lengthOf(getPath(body, p));
    if (n !== Number(want)) failed.push(`${p} length ${n === undefined ? 'n/a' : n}, expected ${want}`);
  }
  for (const e of flags.minLen) {
    const [p, want] = splitPair(e, '--min-len');
    const n = lengthOf(getPath(body, p));
    if (n === undefined || n < Number(want)) failed.push(`${p} length ${n === undefined ? 'n/a' : n}, expected at least ${want}`);
  }
  if (isGql && !flags.allowErrors && body && Array.isArray(body.errors) && body.errors.length) {
    failed.push(`graphql errors: ${body.errors.map((x) => (x && x.message) || String(x)).slice(0, 3).join(' | ')}`);
  }
  return failed;
}

async function send(method, target, flags, bodyText, isGql) {
  const url = resolveUrl(target);
  const headers = { accept: 'application/json, text/plain, */*' };
  if (bodyText !== undefined) headers['content-type'] = 'application/json';
  for (const h of flags.header) {
    const i = h.indexOf(':');
    if (i < 1) envFail(`--header needs "name: value", got ${h}`);
    headers[h.slice(0, i).trim().toLowerCase()] = h.slice(i + 1).trim();
  }
  if (AUTH_ENV) {
    const v = process.env[AUTH_ENV];
    if (!v) envFail(`AUTH_ENV names ${AUTH_ENV} but that environment variable is empty or unset`);
    headers.authorization = v;
  }
  const t0 = Date.now();
  let res;
  try {
    res = await fetch(url, { method, headers, body: bodyText, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    envFail(`${method} ${url.pathname} failed: ${(e.cause && e.cause.code) || e.name}: ${e.message}`);
  }
  const ms = Date.now() - t0;
  const raw = method === 'HEAD' ? '' : await res.text();
  const ctype = res.headers.get('content-type') || '';
  let json;
  if (/json/i.test(ctype) || /^\s*[[{]/.test(raw)) { try { json = JSON.parse(raw); } catch { json = undefined; } }

  const result = {
    ok: true, method, url: url.origin + url.pathname + url.search, status: res.status, ms,
    headers: {}, bytes: Buffer.byteLength(raw),
  };
  for (const h of ['content-type', 'cache-control', 'etag', 'location', 'www-authenticate']) {
    if (res.headers.get(h)) result.headers[h] = res.headers.get(h);
  }
  const shown = json !== undefined ? JSON.stringify(json) : raw;
  if (shown.length > MAX_BODY) { result.bodyPreview = shown.slice(0, MAX_BODY); result.bodyTruncated = true; }
  else if (json !== undefined) result.body = json;
  else result.bodyText = raw;
  if (isGql && json && Array.isArray(json.errors)) result.graphqlErrors = json.errors.length;

  if (flags.save) {
    if (!/^[\w.-]+$/.test(flags.save)) envFail('--save name may only contain letters, digits, dot, dash, underscore');
    fs.mkdirSync(OUT_DIR, { recursive: true });
    const file = path.join(OUT_DIR, flags.save + (json !== undefined ? '.json' : '.txt'));
    fs.writeFileSync(file, json !== undefined ? JSON.stringify(json, null, 2) + '\n' : raw);
    result.saved = path.relative(E2E_DIR, file);
  }

  const failed = check(flags, res.status, json, isGql);
  if (failed.length) { result.ok = false; result.failed = failed; return out(result, 1); }
  return out(result, 0);
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || cmd === 'help' || cmd === '--help') { process.stdout.write(HELP + '\n'); return; }
  if (typeof fetch !== 'function') envFail('Node 18+ is required (global fetch is missing)');
  const { pos, flags } = parseArgs(rest);

  if (cmd === 'get' || cmd === 'head') {
    if (pos.length < 1) envFail(`usage: run.sh drive ${cmd} <path|url> [flags]`);
    return send(cmd.toUpperCase(), pos[0], flags, undefined, false);
  }
  if (cmd === 'gql') {
    if (pos.length < 1) envFail('usage: run.sh drive gql <query|@file> [--vars <json>] [flags]');
    let doc = pos[0];
    if (doc.startsWith('@')) {
      try { doc = fs.readFileSync(doc.slice(1), 'utf8'); } catch (e) { envFail(`cannot read ${doc.slice(1)}: ${e.message}`); }
    }
    if (!ALLOW_WRITES && hasWriteOperation(doc)) {
      envFail('refusing a GraphQL mutation or subscription: ALLOW_WRITES=0 (tools/config.sh, project.md). Queries only.');
    }
    let variables;
    if (flags.vars !== undefined) { try { variables = JSON.parse(flags.vars); } catch { envFail('--vars is not valid JSON'); } }
    return send('POST', flags.path || GQL_PATH, flags, JSON.stringify({ query: doc, variables }), true);
  }
  if (cmd === 'request') {
    if (pos.length < 2) envFail('usage: run.sh drive request <METHOD> <path> [json-body] [flags]');
    const method = pos[0].toUpperCase();
    if (!SAFE_METHODS.has(method) && !ALLOW_WRITES) {
      envFail(`refusing ${method}: ALLOW_WRITES=0 (tools/config.sh, project.md). Only GET, HEAD and OPTIONS.`);
    }
    if (pos[2] !== undefined) { try { JSON.parse(pos[2]); } catch { envFail('the body argument is not valid JSON'); } }
    return send(method, pos[1], flags, pos[2], false);
  }
  envFail(`unknown command ${cmd}; run 'run.sh drive help'`);
}

main().catch((e) => envFail(`${e.name}: ${e.message}`));
