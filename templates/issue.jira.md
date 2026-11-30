<!--
Jira task contract, team format. Written in English. The writer seat fills it;
`bin/check-task --template jira` must pass before it goes to Jira. Headings are fixed: check-task
reads the text after the emoji. Say goal, constraints and evidence; do not prescribe the
implementation. These comments are dropped by check-task; do not post them.
-->

Related to <Epic or parent key (PROJ-NNNN), or `none` for a standalone task.>

### 🔍 Problem Statement

<One sentence: who gets what from this ticket, and which part of the epic it is.>

* <Current state: `file:line`, measured numbers with the date.>

### 💡 Proposed Solution

* <A closed decision with a short reason. Nothing left open; an unsettled trade-off goes back to the epic.>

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
