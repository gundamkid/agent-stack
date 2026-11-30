// Turns Playwright's JSON report into a short per-case summary (JSON on stdout).
// Case ID = the "[ID]" prefix of the test title. A test that passed only on retry is "flaky".
const fs = require('fs');

const report = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const cases = [];

function walk(suite) {
  (suite.specs || []).forEach((spec) => {
    const m = /^\[([^\]]+)\]\s*(.*)$/.exec(spec.title);
    spec.tests.forEach((t) => {
      const last = t.results[t.results.length - 1] || {};
      const err = (last.error && last.error.message) || '';
      cases.push({
        id: m ? m[1] : spec.title,
        title: m ? m[2] : spec.title,
        status: t.status === 'expected' ? 'passed' : t.status === 'unexpected' ? 'failed' : t.status,
        retries: Math.max(0, t.results.length - 1),
        durationMs: t.results.reduce((s, r) => s + (r.duration || 0), 0),
        error: err.replace(/\u001b\[[0-9;]*m/g, '').split('\n').slice(0, 3).join(' | ').slice(0, 400),
      });
    });
  });
  (suite.suites || []).forEach(walk);
}
(report.suites || []).forEach(walk);

const count = (s) => cases.filter((c) => c.status === s).length;
process.stdout.write(
  JSON.stringify(
    { total: cases.length, passed: count('passed'), failed: count('failed'), flaky: count('flaky'), skipped: count('skipped'), cases },
    null,
    2
  ) + '\n'
);
