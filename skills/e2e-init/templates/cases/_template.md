# <Area> cases

Copy one block per case. Keep IDs stable (`AREA-001`); never reuse a retired ID.

---
id: AREA-001
title: <what is verified, in one line>
status: draft          # draft | active | flaky | retired
tags: [smoke]
spec: tools/specs/<file>.spec.js
ticket:                # e.g. PROJ-1234, optional
writes: false          # true = mutates data; skipped unless project.md allow_writes
---

**Steps**
1. <action>
2. <action>

**Expected**
- <observable result, specific enough to assert>

**Notes**
- <data assumptions, known flakiness, what is deliberately not checked>

---

Spec skeleton (`tools/specs/<file>.spec.js`):

```js
const { test, expect } = require('@playwright/test');
const { guardWrites, collectConsoleErrors, attachConsoleErrors } = require('./_helpers');

// Title starts with [CASE-ID]; keep @draft until the case is promoted to active.
test('[AREA-001] <title> @draft', async ({ page }, testInfo) => {
  await guardWrites(page);
  const errors = collectConsoleErrors(page);
  const res = await page.goto('/');
  expect(res.status()).toBe(200);
  await attachConsoleErrors(testInfo, errors);
});
```
