// Shared helpers for specs. Test titles must start with "[CASE-ID]" and carry "@draft" until promoted.
// Pin note: e2e-init pins @playwright/test in tools/package.json to the browser cached in ~/.cache/ms-playwright;
// change both together.

// A request counts as a write unless it is GET/HEAD/OPTIONS or a POST carrying only GraphQL queries
// (JSON body, one operation or a batch, no top-level mutation/subscription operation; strings and comments
// are removed first, and a field named `subscription` inside braces does not count).
// A read the app sends as a non-GraphQL POST counts as a write too: blocked while allow_writes is false.
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
function stripGraphql(q) {
  return q.replace(/"""[\s\S]*?"""|"(?:\\.|[^"\\])*"|#[^\n]*/g, '');
}
function writesGraphql(q) {
  const re = /[{}]|\b(mutation|subscription)\b/g;
  let depth = 0;
  for (let m; (m = re.exec(stripGraphql(q))); ) {
    if (m[0] === '{') depth++;
    else if (m[0] === '}') depth--;
    else if (depth === 0) return true;
  }
  return false;
}
function isWrite(req) {
  const method = req.method();
  if (SAFE_METHODS.has(method)) return false;
  if (method !== 'POST') return true;
  let ops;
  try { ops = [].concat(JSON.parse(req.postData() || '')); } catch { return true; }
  return !(ops.length && ops.every((o) => o && typeof o.query === 'string' && !writesGraphql(o.query)));
}

// Where a write goes while allow_writes is false. To the app's own site (the E2E_BASE_URL host without a
// leading `www.`, or a subdomain of it): aborted, so the app shows its failure path and drive lists it under
// `blocked`. To any other host (an analytics beacon such as GA4 `/g/collect`, a third-party widget):
// answered inside the browser with 204, so nothing leaves the machine, the page logs no network error and
// analytics gets no test traffic; drive lists it under `stubbed`.
function appSite() {
  try { return new URL(process.env.E2E_BASE_URL || 'http://localhost:3000').hostname.replace(/^www\./, ''); }
  catch { return ''; }
}
function isAppSite(url) {
  const site = appSite();
  let host;
  try { host = new URL(url).hostname; } catch { return true; }
  return !site || host === site || host.endsWith(`.${site}`);
}
// 'continue' | 'abort' | 'stub' for one request.
function writeAction(req) {
  if (!isWrite(req)) return 'continue';
  return isAppSite(req.url()) ? 'abort' : 'stub';
}
function applyWriteAction(route, action) {
  if (action === 'abort') return route.abort('blockedbyclient');
  if (action !== 'stub') return route.continue();
  const origin = route.request().headers().origin;
  return route.fulfill({
    status: 204,
    headers: origin ? { 'access-control-allow-origin': origin, 'access-control-allow-credentials': 'true' } : {},
  });
}

// Blocks data writes (see isWrite and writeAction) unless E2E_ALLOW_WRITES=1.
async function guardWrites(page) {
  if (process.env.E2E_ALLOW_WRITES === '1') return;
  await page.route('**/*', (route) => applyWriteAction(route, writeAction(route.request())));
}

function collectConsoleErrors(page) {
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300));
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e.message).slice(0, 300)}`));
  return errors;
}

async function attachConsoleErrors(testInfo, errors) {
  if (errors.length) {
    await testInfo.attach('console-errors', { body: errors.join('\n'), contentType: 'text/plain' });
  }
}

module.exports = { isWrite, isAppSite, writeAction, applyWriteAction, guardWrites, collectConsoleErrors, attachConsoleErrors };
