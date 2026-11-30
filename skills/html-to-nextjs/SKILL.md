---
name: html-to-nextjs
model: sonnet
description: Convert static HTML mockups (Stitch, Figma export, hand-written HTML + Tailwind CDN) into Next.js App Router components using Tailwind v4 and shadcn/ui. Use when the user has an HTML design/mockup to port, mentions "mockup", "html to react", "port design", "convert html to nextjs", or asks to build a page/widget from an HTML reference.
---

# html-to-nextjs

Port a static HTML mockup into production Next.js (App Router) + Tailwind v4 + shadcn/ui. Goal: faithful look, real components, theme tokens, no hardcoded values.

## Before coding

1. **Read the whole mockup** (all modes: light + dark if both exist) and any design doc (DESIGN.md, tokens prose). Note repeated blocks, interactive parts, states.
2. **Inspect target repo**: `package.json` (Next/Tailwind/shadcn versions), `app/globals.css`, `components/ui/*`, `components.json`, existing layout/fonts. Reuse before creating.
3. **Check decisions needing approval** (new deps, file placement, shared contracts). Stop and ask; do not self-approve.
4. If spec lists widget IDs, work **one widget at a time**: one component file, one commit.

## Workflow

### 1. Tokens first (never skip)
- Pull colors, type scale, radius, spacing, shadows from the mockup's `tailwind.config` script block or design doc.
- Define as CSS vars in `globals.css`: `:root` = light, `.dark` = dark. Map to shadcn vars (`--background`, `--foreground`, `--card`, `--primary`, `--muted`, `--border`, `--ring`...). Add custom tokens (e.g. `--score-*`) for domain colors.
- Tailwind v4: expose via `@theme inline { --color-x: var(--x); }`. No `tailwind.config.js` needed.
- Type scale / radius / spacing shared across both modes; only colors differ.
- Mockup used a raw palette (hex)? Convert to the token layer once; components reference tokens only.

### 2. Fonts
- `next/font/google` in root layout, expose as CSS var (`variable: "--font-x"`), wire in `@theme inline` (`--font-sans`, `--font-heading`).
- Set `subsets` for the product language (e.g. `['latin','vietnamese']`). Verify diacritics render.

### 3. Theme
- `next-themes` `ThemeProvider` with `attribute="class"`, explicit `defaultTheme`, `enableSystem` as decided, `suppressHydrationWarning` on `<html>`.
- Toggle: client component, icon swap, localized aria-label. Avoid hydration mismatch (render after mount or use CSS-only icon swap with `dark:` classes).

### 4. Convert markup
Mechanical rules:
- `class` to `className`, `for` to `htmlFor`, inline `style="..."` to object or (better) Tailwind class, self-close void tags, HTML comments to `{/* */}`, `tabindex` to `tabIndex`, SVG attrs camelCase.
- Strip Tailwind CDN `<script>`, mockup `<style>` hacks (e.g. hiding scrollbars), fake data, lorem.
- Replace arbitrary values and hex (`text-[#1a2b3c]`, `bg-[#...]`) with token classes. If no token fits, add a token; do not inline hex.
- Icons: swap Material Symbols / font icons for `lucide-react` (or project's established set). Map by meaning, check name exists.
- Images: `next/image` with explicit `width`/`height` or `fill` + sized parent; add remote host to `images.remotePatterns` (needs approval if new). Always give `alt`.
- Links: `next/link`, not `<a href>` for internal routes.
- Active nav state via `usePathname` (client) or pass from server.
- Interactions in mockup JS (toggles, dropdowns, tabs): use shadcn primitives (`Sheet`, `DropdownMenu`, `Tabs`, `Dialog`) instead of porting raw JS.

### 4b. Embedded images (blob / base64 / data URI)
Mockups often inline images as `data:image/...;base64,...`, `blob:` URLs, or giant inline `<svg>`. Never ship these in components. Extract and organize so a CDN can serve them later.

1. **Find**: grep mockup for `data:image`, `blob:`, `url(data:`, large `<svg>` / `<image href=`.
2. **Decode to files** (script in scratchpad, not in the repo): base64 decode, detect type from the mime prefix. `blob:` URLs are not recoverable from static HTML; ask the user for the source file or use a placeholder and flag it.
3. **Classify**:
   - Logo, icon, simple vector: keep/convert to **SVG** file (SVGO-clean) or a React icon component if it needs `currentColor` theming.
   - Photo / cover / hero / avatar: raster. Convert to **WebP** (or AVIF), sensible max dimensions, strip metadata.
   - Sample/fake content (game covers, user avatars): do **not** ship as real assets; use a placeholder or API data. Flag in report.
4. **Name and arrange** by purpose, kebab-case, no hash soup: `public/images/{brand,hero,placeholders,icons}/<name>.<ext>`. Dedupe identical images (compare hash) so one file is referenced many times. Use the repo's existing assets folder if one exists; ask if placement is unclear.
5. **Reference through one indirection** so switching to a CDN is a one-line change: a helper such as `assetUrl('brand/logo.svg')` that prefixes `process.env.NEXT_PUBLIC_ASSET_BASE_URL ?? ''` (new env var = ask first). Pair with `next/image` and `images.remotePatterns` for the CDN host.
6. Set `width`/`height` (or `fill` + sized parent), `alt`, `priority` only for above-the-fold LCP image; `sizes` for responsive.
7. Large files stay out of git when possible (note size budget); report list of extracted assets: path, size, type, where used.

**Image cannot be recovered** (`blob:` URL, truncated data URI, dead/expired remote link, `<img>` with no `src`): do not invent or substitute stock/AI images. Use a neutral placeholder, and **feed back to the user** in the final report: where the image is, what it should be, and who needs to supply the real file. Do not block the rest of the work on it.

### 5. Componentize
- **Server component by default.** Add `"use client"` only for state, effects, browser APIs, event handlers, `next-themes`, `usePathname`.
- One concern per file. Repeated block in mockup (3+ times) becomes a component with typed props. Primitive UI (button, badge, card, input, separator, sheet) comes from shadcn: `npx shadcn@latest add <name>`, then style via variants/tokens, not by forking markup.
- Variants via `cva` (`class-variance-authority`) + `cn()` from `lib/utils`. Props typed, no `any`.
- Colocate by kind: `components/ui` (shadcn), `components/layout` (header/footer/shell), `components/common` or feature folder (domain widgets). Follow the repo's existing layout; ask if placement unspecified.

### 6. States and a11y
- Every data widget: loading (skeleton), empty, error. Use `loading.tsx`, `error.tsx`, `not-found.tsx` at route level; one failing widget must not break the page (Suspense + error boundary per widget).
- Semantic landmarks (`header`, `nav aria-label`, `main`, `footer`), one `h1` per page, keyboard focus visible, contrast OK in both themes, `aria-label` in UI language.
- Do not code sections without real data (no fake placeholder content) unless spec says so.

### 7. Responsive
- Mockup usually desktop-only. Build mobile-first: 1 col mobile, 2-3 tablet, spec grid on desktop. Check header collapses to a mobile menu. Add container max-width + gutter tokens.

### 8. Verify
- `npm run lint` and `npm run build` pass (typecheck included).
- Grep for leftovers: `grep -rnE "#[0-9a-fA-F]{3,8}\b|\[#" components app` should be empty outside token definitions.
- Run dev server, compare against mockup in both modes at mobile + desktop widths. Use a browser skill/tool if available; otherwise state that visual check was not done.
- Unit-test pure logic (tier/threshold mapping, formatters). Needs a test runner; if none installed, ask before adding one.

## Output hygiene
- Match surrounding code style, comment density, naming.
- UI strings in the product language, in one place if i18n is planned.
- No SEO/analytics unless asked; basic `<title>` and single `h1` only.
- Report: widgets done, deviations from mockup (and why), anything skipped, what was not verified.

## Common pitfalls
- Hydration flash from theme: forget `suppressHydrationWarning` or default mismatch.
- Tailwind v4 dynamic classes (`bg-${x}`) get purged; map via lookup object with full class strings.
- `next/image` without remote host config fails at runtime.
- Fixed `h-screen` / pixel widths from mockup break mobile; prefer `min-h-dvh`, fluid widths.
- Copying mockup's `::-webkit-scrollbar{display:none}`: harms usability, drop it.
- Forking shadcn components inline instead of using variants makes later theme changes painful.
