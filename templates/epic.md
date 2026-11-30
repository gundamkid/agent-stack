---
epic: <slug>
status: draft | discuss | approved | done
repo: <repo name in registry>
tracker: <github-project#N | jira:KEY>
updated: YYYY-MM-DD
---

# Epic: <tên ngắn>

> Lives in the vault (`$VAULT_ROOT/Projects/<repo>/epics/<slug>.md`). Planner seat writes it, the user discusses
> and approves it: this is the main gate of the work. Issues are written only after `status: approved`.
> Copy **Mục tiêu** and **Điều kiện xong** verbatim into every child issue (`## Epic`) and every PR (`## Why`).
> Done: keep the file (it is the "why" record). Set `status: done`, delete `## Ghi chú resume`.
> The repo's decisions log gets one row pointing here, not a copy of the decisions.

## Mục tiêu

<Một câu: ai được gì. Không nói cách làm.>

## Điều kiện xong

- <Mệnh đề đo được, pass hoặc fail. Ví dụ: "người dùng tới được mọi game published bằng next, mỗi trang < 300 ms ở origin".>

## Hiện trạng

- <`file:line`, số đo, ngày đo. Sự thật, không phỏng đoán nguyên nhân.>

## Phương án

| Phương án | Được | Mất |
|---|---|---|
| A | | |
| B | | |

## Quyết định đã chốt

| # | Quyết định | Lý do | Ngày |
|---|---|---|---|
| D1 | | | |

Stop-and-ask items (schema, API shape, env var, new dependency, architecture) are decided here,
not inside an issue or a PR.

## Câu hỏi mở

- <Phải trống trước khi `status: approved`. Sự thật quan sát được thì agent tự đo; lựa chọn sản phẩm thì hỏi user.>

## Issue con

| Issue | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| #N | | | |

Order: the least certain unit first, verification before features. Each issue lands on its own.

## Out of scope

- <...>

## Ghi chú resume

<Trạng thái dở dang để harness/model khác ngồi vào tiếp: nhánh, commit WIP, việc kế tiếp. Xoá khi epic `done`.>
