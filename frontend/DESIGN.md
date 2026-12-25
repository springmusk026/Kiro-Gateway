# Kiro Gateway console — UI conventions

Stack: TanStack Start (SPA mode) + TanStack Router (file routes) + TanStack Query,
shadcn/ui (new-york, Tailwind v4, Radix), lucide icons, sonner toasts.
The build is static and served by the Go binary under `/admin` (`npm run build`
publishes to `../web`). API calls go to `/admin/api/*` with the session cookie and
the `X-Requested-With` header the server requires for cookie-authenticated changes —
always use `src/lib/api.ts` (`get`/`post`/`put`/`del`), never `fetch` directly.

## Look and feel

The console is flat and calm, with one strong moment per page at most. Order of
emphasis: position and size first, then tone, then colour. Shadows come last.

**Surfaces**, from strongest to quietest:
1. **Blue field** (`HalftoneField`): the only saturated surface, with a dotted
   skyline that dissolves into the page. Overview (drawn from real requests),
   sign-in and the public pages (`PublicPage`). Nowhere else, and never two on a page.
2. **Floating strip**: `border bg-card shadow-card`, overlapping the edge of the
   field. The only in-page element with a shadow.
3. **Card**: white with a hairline (`Card`), for content you work in: tables,
   charts, forms.
4. **Tile** (`Tile`, `bg-tile`): grouped by tone, no border and no shadow, for
   supporting content next to cards.
5. **Nothing**: a `SectionTitle` with content directly on the page.

Do not put a card inside a card, give every group the same card, or place more
than one row of number cards on a page.

**Numbers.** `Figure` for the one or two numbers that matter (large value, quiet
label, small unit), `SpecGrid`/`Spec` for the rest (label above value, no boxes),
`RuleList` for label-value rows. Do not colour a number because it is good: a
value is ink, and turns `warning` or `danger` only when someone should act.

**Colour.** Blue (`primary`) means a link, focus, selection or progress. Ink is
the main action and the current page. Status text uses `success`, `warning` and
`destructive` (dark enough to read on white and on their `-soft` tint); bars and
dots use the brighter `-fill` step. No gradients except the field. Icons are
`text-muted-foreground` or ink; do not put each one in a tinted square.

**Status** in rows is `StatusText`: a dot and a word. Use a `Badge` only for a
tag that must stand out from text around it. Not every attribute is a badge.

**Controls.** One default (ink pill) button per screen. `ToggleGroup` and
`TabsList` are pill tracks with a raised thumb. Filters in a toolbar are
`SelectTrigger size="pill"`; form fields are 40px with `rounded-lg`. Links that
lead onward are `TextLink` ("Open analytics" with an arrow).

**Limits** use `Meter`: blue, amber from 80%, red from 95%.

**Type.** Inter for text, Geist (`font-display`, 500, tight tracking) for
headings and figures, `font-mono` only for things people copy or type (model
ids, keys, paths, code). Sentence case everywhere; no uppercase labels. Numbers
use `tabular`. Supporting text is 12px or larger.

**Tables.** Rows are one or two lines, never three. The first column carries the
name; put rare facts in the detail sheet. Numbers align right. On phones a table
becomes a list of rows, not a sideways scroll.

## Motion
- Entrances are short and ease out: `animate-panel-in` (160ms, 4px rise) for
  pages and panels, `animate-rise` for page sections, `stagger` for lists.
- Hover changes animate **colour only**, over 150ms. Only `transform`,
  `opacity` and colour are transitioned — never `all`, never layout.
- Tooltips and popovers scale in from their trigger
  (`origin-[--radix-popover-content-transform-origin]`), never from `scale(0)`.
- Do not animate keyboard-triggered or very frequent actions.

## "Alive" without noise
- The page enters once (`animate-panel-in` on the shell). Do not stagger or animate
  individual sections on top of it.
- Live state uses a pulsing dot (`StatusText live`).
- Loading uses `Skeleton` shaped like the content, never spinners alone.
- Every mutation gives feedback: optimistic update where safe, `toast.success`
  on completion, `toast.error(err.message)` on failure; buttons show a
  `Loader2` spinner and disable while pending.
- Destructive actions confirm via `useConfirm()` (`components/app/confirm.tsx`).
- Empty states use `EmptyState` with an icon, one sentence and a next action.
- Respect `prefers-reduced-motion` (the shared utilities already do).

## Structure
- Routes: `src/routes/_app/<page>.tsx` (already created). Keep route files thin;
  put page sections in `src/components/<area>/`.
- Data: React Query. Area hooks live in `src/lib/queries.<area>.ts`; shared keys
  in `qk` (`src/lib/queries.ts`). Invalidate the relevant keys after mutations.
- Types: `src/lib/types.ts` mirrors the backend wire format exactly.
- Text: every user-visible string goes through `useI18n().t(key)`. English
  strings for an area live in `src/locales/en.<area>.ts` with keys prefixed by
  the area (`accounts.…`). Chinese and Vietnamese fall back to English.
- Shared building blocks: `PageHeader`, `SectionTitle`, `Figure`, `SpecGrid`,
  `Tile`, `RuleList`, `Meter`, `StatusText`, `TextLink`, `EmptyState`, `CopyButton`,
  `CodeBlock`, `useConfirm`, formatting helpers in `lib/format.ts`.

## Accessibility
- Every icon-only button has `aria-label` (and usually a `Tooltip`).
- Form controls have `<Label htmlFor>`; dialogs have titles.
- Keyboard: everything reachable; ⌘K opens the command palette.
