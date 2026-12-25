# Kiro Gateway console — UI conventions

Stack: TanStack Start (SPA mode) + TanStack Router (file routes) + TanStack Query,
shadcn/ui (new-york, Tailwind v4, Radix), lucide icons, sonner toasts.
The build is static and served by the Go binary under `/admin` (`npm run build`
publishes to `../web`). API calls go to `/admin/api/*` with the session cookie and
the `X-Requested-With` header the server requires for cookie-authenticated changes —
always use `src/lib/api.ts` (`get`/`post`/`put`/`del`), never `fetch` directly.

## Look and feel
- Warm paper neutrals (`background`, `card`, `muted`, `border`) and one saturated
  blue accent (`primary`) for links, focus, selection and the active state.
  Semantic colours: `success`, `warning`, `destructive`, `info` — always paired
  with an icon or label, never colour alone. Statuses sit on their tinted
  `-soft` background (`bg-success-soft text-success`), never on a solid fill.
- **Buttons.** The default button is solid ink (`bg-ink`, a full pill) and is
  the *one* primary action on a screen ("Add account", "Sign in", "Save"). It
  inverts to white in dark mode. `outline` is a hairline on the surface for
  secondary actions; `ghost` for icon controls and low-emphasis actions;
  `brand` only where the blue must carry the action. Every button presses:
  `active:scale-[0.97]` over 120–150ms.
- **Headings** use the display face (`font-display`, Geist) at weight 500 with
  tight tracking (`-0.02em`; page titles `-0.03em`). Do not add `font-semibold`
  to an `h1`–`h3`; it overrides the display weight. Small uppercase *labels*
  (`text-xs uppercase tracking-wide`) are the exception and stay semibold.
- **Panels** are `rounded-2xl` with a soft layered `shadow-card` and no border;
  use `surface-lift` for a card that should gain depth on hover. Controls are
  `rounded-lg`; icon-only buttons and the navigation are full pills.
- **Icons** in navigation and stat tiles are drawn at `strokeWidth` 1.9 (2.2
  when active) so they sit lightly next to text.
- Typography: Inter for body and UI; Geist for headings and large figures.
  Numbers use the `tabular` class; IDs, keys and code use `font-mono`.
- Density: tables `text-sm`, rows ~44px; forms grouped in cards with a short
  description under each title.

## Motion
- Entrances are short and ease out: `animate-panel-in` (160ms, 4px rise) for
  pages and panels, `animate-rise` for page sections, `stagger` for lists.
- Hover changes animate **colour only**, over 150ms. Only `transform`,
  `opacity` and colour are transitioned — never `all`, never layout.
- Tooltips and popovers scale in from their trigger
  (`origin-[--radix-popover-content-transform-origin]`), never from `scale(0)`.
- Do not animate keyboard-triggered or very frequent actions.

## "Alive" without noise
- Page sections enter with `stagger` (children rise in sequence) or `animate-rise`.
- Live numbers use `useAnimatedNumber` / `StatCard`.
- Live state uses a pulsing dot (`animate-pulse-ring` + text colour).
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
- Shared building blocks: `PageHeader`, `StatCard`, `EmptyState`, `CopyButton`,
  `CodeBlock`/`InlineCode`, `useConfirm`, formatting helpers in `lib/format.ts`.

## Accessibility
- Every icon-only button has `aria-label` (and usually a `Tooltip`).
- Form controls have `<Label htmlFor>`; dialogs have titles.
- Keyboard: everything reachable; ⌘K opens the command palette.
