<!--
Jira bug contract, team format. Written in English. The writer seat fills it from observed
evidence; `bin/check-task --template jira-bug` must pass before it goes to Jira. Headings are
fixed: check-task reads the text after the emoji. State what was observed and what must hold
after the fix; do not prescribe the fix. These comments are dropped by check-task; do not post them.
-->

Related to <Epic, parent or the ticket that introduced it (PROJ-NNNN), or `none`.>

### 🐞 Bug Description

<One sentence: what is broken, for whom, and where.>

### 🔁 Steps to Reproduce

<Environment (URL, branch or build, account type), date observed.>

1. <...>
2. <...>

### 🎯 Expected Behavior

* <What the user or caller should observe.>

### ❌ Actual Behavior

* <What happens now, with evidence: response, log line, screenshot path, `file:line`. Measured in this session, with the date.>

### 💡 Proposed Solution

* <A closed decision with a short reason (what must be kept, what data is fixed or left). Nothing left open.>

### ✅ Acceptance Criteria

* AC1: Given <state>, When <action>, Then <one observable result>.
* AC2: <...>

### 🛠 Technical Notes

Files:

* Edit: `<path/>`
* Do not edit: `<path/>` (<reason>)

Verify (one line per AC):

* AC1: `<command>` → now <x> → expected <y>
* AC2: `<command>` → now <x> → expected <y>

### 🚫 Out of Scope

* <...>
