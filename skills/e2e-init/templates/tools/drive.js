// Driver CLI: lets an agent drive the running app step by step and capture evidence.
// One headless Chromium stays alive between commands (CDP on DRIVE_CDP_PORT), so page state
// (URL, scroll, viewport) carries over from one command to the next.
// Called through `tools/run.sh drive <command> [args]`; `run.sh drive help` lists the commands.
// Every command prints one JSON line on stdout. Exit 0 ok, 1 the command failed on the page, 2 environment.
// Unless E2E_ALLOW_WRITES=1, every request the page sends while a command runs is checked: any method other
// than GET/HEAD/OPTIONS is a write unless it is a GraphQL query. A write to the app's own site is aborted and
// listed under `blocked`; a write to another host (analytics beacon) is answered with 204 inside the browser
// and listed once per method + URL path under `stubbed` (see writeAction in specs/_helpers.js).
const { chromium } = require('@playwright/test');
const { writeAction, applyWriteAction } = require('./specs/_helpers');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const E2E_DIR = path.resolve(__dirname, '..');
const RUN_DIR = path.join(E2E_DIR, '.run');
const PID_FILE = path.join(RUN_DIR, 'browser.pid');
const SHOTS_DIR = path.join(E2E_DIR, 'reports', 'drive');
const PORT = Number(process.env.DRIVE_CDP_PORT || 9333);
const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';
const CDP = `http://127.0.0.1:${PORT}`;
const ALLOW_WRITES = process.env.E2E_ALLOW_WRITES === '1';
const BLOCKED = []; // writes to the app aborted during this command, reported in its JSON line
const STUBBED = new Set(); // writes to other hosts answered with 204 during this command, one entry per method + URL path

const VIEWPORTS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };

const HELP = `usage: run.sh drive <command> [args]

Session
  open [desktop|mobile]     start the browser (default desktop 1440x900, mobile 390x844)
  close                     stop the browser started by open
  viewport desktop|mobile   resize the current page

Navigation
  goto <path|url>           open a page (path is relative to BASE_URL) and wait until it settles
  back | reload             browser back / reload, then wait until it settles
  url                       print the current URL and title

Inspection
  snapshot [selector]       accessibility tree (YAML) of the page or of one element
  text <selector>           visible text of the first match
  count <selector>          number of matches
  attr <selector> <name>    attribute of the first match (e.g. href)
  screenshot <name> [full]  save reports/drive/<name>.png (full = whole page)
  eval <js expression>      evaluate in the page; inspection only, never the main proof

Interaction (each waits until the page settles)
  click <selector>          click the first match
  type <selector> <text>    fill an input
  select <selector> <label> choose an option of a native <select> by its visible label
  press <key>               keyboard key or chord, e.g. Enter, Escape, Shift+Tab

Selectors are Playwright selectors. Prefer roles and ARIA names:
  'role=link[name="Next page"]'  'role=navigation[name="Pagination"]'  'text=No results'
CSS works as a fallback: 'main h1'.`;

function guarded() {
  return { ...(BLOCKED.length ? { blocked: BLOCKED } : {}), ...(STUBBED.size ? { stubbed: [...STUBBED] } : {}) };
}
function out(obj, code = 0) {
  obj = { ...obj, ...guarded() };
  process.stdout.write(JSON.stringify(obj) + '\n');
  process.exit(code);
}
function envFail(msg) { out({ ok: false, env: true, error: msg }, 2); }

function pidAlive() {
  try { process.kill(Number(fs.readFileSync(PID_FILE, 'utf8')), 0); return true; } catch { return false; }
}

async function connect() {
  if (!pidAlive()) envFail('browser not open: run `run.sh drive open` first');
  try {
    const browser = await chromium.connectOverCDP(CDP);
    const context = browser.contexts()[0];
    const page = context.pages()[0] || (await context.newPage());
    if (!ALLOW_WRITES) {
      await context.route('**/*', (route) => {
        const req = route.request();
        const action = writeAction(req);
        if (action === 'abort') BLOCKED.push(`${req.method()} ${req.url()}`);
        if (action === 'stub') {
          const u = new URL(req.url());
          STUBBED.add(`${req.method()} ${u.origin}${u.pathname}`);
        }
        return applyWriteAction(route, action);
      });
    }
    return { browser, page };
  } catch (e) {
    envFail(`cannot connect to browser on ${CDP}: ${e.message.split('\n')[0]}`);
  }
}

async function settle(page) {
  await page.waitForLoadState('load');
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
}

async function info(page) {
  return { url: page.url(), title: await page.title().catch(() => '') };
}

async function open(size = 'desktop') {
  if (!VIEWPORTS[size]) envFail(`unknown viewport ${size}`);
  if (pidAlive()) out({ ok: true, note: 'browser already open' });
  fs.mkdirSync(RUN_DIR, { recursive: true });
  const userData = path.join(RUN_DIR, 'browser-profile');
  fs.rmSync(userData, { recursive: true, force: true }); // fresh profile: no cookies or cache from an earlier session
  const { width, height } = VIEWPORTS[size];
  const child = spawn(
    chromium.executablePath(),
    ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${userData}`,
      `--window-size=${width},${height}`, '--no-first-run', '--no-default-browser-check', 'about:blank'],
    { detached: true, stdio: 'ignore' }
  );
  child.unref();
  fs.writeFileSync(PID_FILE, String(child.pid));
  for (let i = 0; i < 50; i++) {
    try {
      const browser = await chromium.connectOverCDP(CDP);
      const page = browser.contexts()[0].pages()[0];
      await page.setViewportSize({ width, height });
      out({ ok: true, viewport: size, pid: child.pid, cdp: CDP });
    } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  envFail('browser did not start');
}

function close() {
  if (!fs.existsSync(PID_FILE)) out({ ok: true, note: 'no browser started by drive' });
  const pid = Number(fs.readFileSync(PID_FILE, 'utf8'));
  try { process.kill(-pid, 'SIGTERM'); } catch { try { process.kill(pid, 'SIGTERM'); } catch {} }
  fs.rmSync(PID_FILE, { force: true });
  out({ ok: true, stopped: pid });
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  if (!cmd || cmd === 'help' || cmd === '--help') { process.stdout.write(HELP + '\n'); return; }
  if (cmd === 'open') return open(args[0]);
  if (cmd === 'close') return close();

  const need = (n, usage) => { if (args.length < n) envFail(`usage: run.sh drive ${usage}`); };
  const { page } = await connect();
  try {
    switch (cmd) {
      case 'viewport': {
        need(1, 'viewport desktop|mobile');
        if (!VIEWPORTS[args[0]]) envFail(`unknown viewport ${args[0]}`);
        await page.setViewportSize(VIEWPORTS[args[0]]);
        return out({ ok: true, viewport: args[0], ...(await info(page)) });
      }
      case 'goto': {
        need(1, 'goto <path|url>');
        const target = new URL(args[0], BASE_URL);
        if (target.origin !== new URL(BASE_URL).origin && process.env.E2E_ALLOW_REMOTE !== '1') {
          envFail(`goto ${target.origin} refused: only BASE_URL ${new URL(BASE_URL).origin} is allowed (E2E_ALLOW_REMOTE=1 to override)`);
        }
        const res = await page.goto(target.toString());
        await settle(page);
        return out({ ok: true, status: res ? res.status() : null, ...(await info(page)) });
      }
      case 'back': await page.goBack(); await settle(page); return out({ ok: true, ...(await info(page)) });
      case 'reload': await page.reload(); await settle(page); return out({ ok: true, ...(await info(page)) });
      case 'url': return out({ ok: true, ...(await info(page)) });
      case 'snapshot': {
        const target = args[0] ? page.locator(args[0]).first() : page.locator('body');
        const yaml = await target.ariaSnapshot({ timeout: 10000 });
        process.stdout.write(JSON.stringify({ ok: true, ...(await info(page)), ...guarded() }) + '\n' + yaml + '\n');
        process.exit(0); // the CDP connection would otherwise keep node alive
      }
      case 'text': {
        need(1, 'text <selector>');
        return out({ ok: true, text: (await page.locator(args[0]).first().innerText({ timeout: 10000 })).trim() });
      }
      case 'count': {
        need(1, 'count <selector>');
        return out({ ok: true, count: await page.locator(args[0]).count() });
      }
      case 'attr': {
        need(2, 'attr <selector> <name>');
        return out({ ok: true, value: await page.locator(args[0]).first().getAttribute(args[1], { timeout: 10000 }) });
      }
      case 'screenshot': {
        need(1, 'screenshot <name> [full]');
        fs.mkdirSync(SHOTS_DIR, { recursive: true });
        const file = path.join(SHOTS_DIR, `${args[0].replace(/[^\w.-]/g, '_')}.png`);
        await page.screenshot({ path: file, fullPage: args[1] === 'full' });
        return out({ ok: true, file, ...(await info(page)) });
      }
      case 'eval': {
        need(1, 'eval <js expression>');
        return out({ ok: true, value: await page.evaluate(args.join(' ')) });
      }
      case 'click': {
        need(1, 'click <selector>');
        await page.locator(args[0]).first().click({ timeout: 10000 });
        await settle(page);
        return out({ ok: true, ...(await info(page)) });
      }
      case 'type': {
        need(2, 'type <selector> <text>');
        await page.locator(args[0]).first().fill(args.slice(1).join(' '), { timeout: 10000 });
        return out({ ok: true, ...(await info(page)) });
      }
      case 'select': {
        need(2, 'select <selector> <option label>');
        await page.locator(args[0]).first().selectOption({ label: args.slice(1).join(' ') }, { timeout: 10000 });
        await settle(page);
        return out({ ok: true, ...(await info(page)) });
      }
      case 'press': {
        need(1, 'press <key>');
        await page.keyboard.press(args[0]);
        await settle(page);
        return out({ ok: true, ...(await info(page)) });
      }
      default:
        envFail(`unknown command ${cmd}; run 'run.sh drive help'`);
    }
  } catch (e) {
    out({ ok: false, error: e.message.replace(/\u001b\[[0-9;]*m/g, '').split('\n').slice(0, 3).join(' | '), ...(await info(page)) }, 1);
  }
}

main();
