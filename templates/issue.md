<!--
Task contract. Writer seat fills it from an approved epic; `bin/check-task` must pass before the
issue goes to Ready. Headings are fixed (check-task reads them). Say goal, constraints and evidence;
do not prescribe the implementation.
-->

## Epic

<Link tới epic doc trong vault, hoặc `none` cho task lẻ.>

> <Mục tiêu của epic, chép nguyên văn.>

## Mục tiêu

<Một câu: issue này giúp ai được gì, là phần nào của epic.>

## Hiện trạng

- <`file:line`, số đo kèm ngày.>

## Quyết định đã chốt

- <Quyết định kèm lý do ngắn. Không còn mục nào để mở; trade-off chưa chốt thì quay về epic.>

## AC

- [ ] AC1: <Mệnh đề pass hoặc fail. Không chứa "hoặc", "nếu", "tuỳ".>
- [ ] AC2: <...>

## Verify

- AC1: `<lệnh>` → <kết quả mong đợi>
- AC2: `<lệnh>` → <kết quả mong đợi>

## Phạm vi file

- Được sửa: `<path/>`, `<path/>`
- Không được sửa: `<path/>` (lý do)

## Out of scope

- <...>

## Refs

- <PR, issue, doc liên quan.>
