# CS Price Tracker v1.1 — Catálogo, buscador y diseño visual Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace v1's hand-edited `config/watchlist.json` with a live search over a free skin-name catalog, persist the user's tracked list server-side (Redis), and give the page an intentional visual design instead of an unstyled table.

**Architecture:** Two new server-side modules (`lib/catalog.ts` for the ByMykel catalog search, `lib/watchlistStore.ts` for Redis-backed persistence) wired into two new API routes (`/api/search-skins`, `/api/watchlist`), consumed by two new Client Components (`SkinSearch`, `WatchlistTable`) rendered from a rewired `app/page.tsx`. `lib/steam.ts` (v1's price client) is reused unchanged. A new `app/globals.css` plus `next/font/google` fonts implement the approved visual design (dark gunmetal background, CS2 rarity colors as functional per-row accents, HUD display face + monospace prices).

**Tech Stack:** Next.js 15 (App Router) + React 19 + TypeScript (already in place from v1), Vitest for unit tests, `@upstash/redis` for persistence, `next/font/google` for self-hosted fonts. No new UI framework — plain CSS with custom properties.

## Global Constraints

- Price source is unchanged: only Steam Community Market's public `priceoverview` endpoint, via the existing `lib/steam.ts` (do not modify it). No Skinport, no other third-party price source.
- Catalog source (names only, never price): `ByMykel/CSGO-API`'s static `skins_not_grouped.json`, fetched with `next: { revalidate: 86400 }` (24h — the catalog barely changes).
- v1.1 DOES have its own API routes (`/api/search-skins`, `/api/watchlist`) and DOES have a database (Redis) — this reverses two of v1's constraints; all other v1 constraints (single price source, `currency` default `1`, 10-minute Steam cache, per-row failure isolation, no retries) still apply unchanged.
- No authentication — the page stays open access; this is an accepted, explicit decision, not a gap to fix.
- Every failure mode must degrade gracefully and explicitly — never a silent blank state, never a crash: catalog unreachable → `{ results: [], error: true }` shown as "no se pudo buscar ahora"; Redis unreachable (including missing credentials, e.g. in a dev environment without a real Upstash account) → `{ items: [], error: true }` shown as "no se pudo cargar tu lista guardada, probá de nuevo"; no matches (not an error) → "No se encontraron skins con ese nombre"; per-row price failure → "no disponible" (unchanged from v1).
- Search results are capped at 8 matches — never send the full ~21k-entry catalog to the browser.
- Visual design tokens (do not invent new ones): background `#14161A`, surface `#1C1F26`, border `#2A2E37`, text `#E8E6E1`, muted text `#9A9CA3`; rarity accents Consumer `#B0C3D9`, Mil-Spec `#4B69FF`, Restricted `#8847FF`, Classified `#D32CE6`, Covert `#EB4B4B`, Contraband/gold `#E4AE39`. Fonts: a condensed HUD display face (Chakra Petch) for the title/inputs, Inter for body text, JetBrains Mono for prices. Animations (sync-dot pulse, row fade-in) must respect `prefers-reduced-motion`.
- No automated UI/e2e tests — same as v1. Automated tests are unit tests only (`lib/catalog.ts`, `lib/watchlistStore.ts`), with `fetch`/Redis client mocked.
- This environment likely has no real Upstash credentials configured. Tasks must still build and degrade gracefully without them (per the graceful-failure constraint above) — full live round-trip verification of persistence (add/remove/reload) is deferred to whoever has real credentials (documented in Task 7's README update), and should be reported as a known limitation in that task's report, not treated as a blocker.

---

### Task 1: Redis-backed watchlist store

**Files:**
- Modify: `package.json` (add `@upstash/redis` dependency)
- Create: `lib/watchlistStore.ts`
- Test: `lib/watchlistStore.test.ts`
- Create: `.env.local.example`

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces: `WatchlistEntry` type (`{ marketHashName: string; rarityColor: string }`) and `getWatchlist(): Promise<WatchlistEntry[]>`, `addToWatchlist(entry: WatchlistEntry): Promise<void>` (deduplicates by `marketHashName`), `removeFromWatchlist(marketHashName: string): Promise<void>`, all from `lib/watchlistStore.ts` — consumed by Task 3's API routes and Task 6's `app/page.tsx`.

- [ ] **Step 1: Add the `@upstash/redis` dependency**

In `package.json`, add to `dependencies`:

```json
    "@upstash/redis": "^1.34.0",
```

Run: `npm install`
Expected: completes with no errors, `@upstash/redis` appears in `node_modules` and `package-lock.json`.

- [ ] **Step 2: Create `.env.local.example`**

```
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

- [ ] **Step 3: Write the failing tests**

Create `lib/watchlistStore.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Redis } from "@upstash/redis";
import { getWatchlist, addToWatchlist, removeFromWatchlist } from "./watchlistStore";

vi.mock("@upstash/redis", () => ({
  Redis: { fromEnv: vi.fn() },
}));

describe("watchlistStore", () => {
  const mockGet = vi.fn();
  const mockSet = vi.fn();

  beforeEach(() => {
    mockGet.mockReset();
    mockSet.mockReset();
    vi.mocked(Redis.fromEnv).mockReturnValue({
      get: mockGet,
      set: mockSet,
    } as unknown as Redis);
  });

  it("getWatchlist returns an empty array when Redis has no stored value", async () => {
    mockGet.mockResolvedValue(null);

    const result = await getWatchlist();

    expect(result).toEqual([]);
  });

  it("getWatchlist returns the stored entries", async () => {
    mockGet.mockResolvedValue([
      { marketHashName: "AK-47 | Redline (Field-Tested)", rarityColor: "#8847ff" },
    ]);

    const result = await getWatchlist();

    expect(result).toEqual([
      { marketHashName: "AK-47 | Redline (Field-Tested)", rarityColor: "#8847ff" },
    ]);
  });

  it("addToWatchlist appends a new entry", async () => {
    mockGet.mockResolvedValue([
      { marketHashName: "AK-47 | Redline (Field-Tested)", rarityColor: "#8847ff" },
    ]);

    await addToWatchlist({ marketHashName: "AWP | Asiimov (Field-Tested)", rarityColor: "#eb4b4b" });

    expect(mockSet).toHaveBeenCalledWith("watchlist:v1", [
      { marketHashName: "AK-47 | Redline (Field-Tested)", rarityColor: "#8847ff" },
      { marketHashName: "AWP | Asiimov (Field-Tested)", rarityColor: "#eb4b4b" },
    ]);
  });

  it("addToWatchlist does not duplicate an entry with the same marketHashName", async () => {
    mockGet.mockResolvedValue([
      { marketHashName: "AK-47 | Redline (Field-Tested)", rarityColor: "#8847ff" },
    ]);

    await addToWatchlist({ marketHashName: "AK-47 | Redline (Field-Tested)", rarityColor: "#8847ff" });

    expect(mockSet).not.toHaveBeenCalled();
  });

  it("removeFromWatchlist removes the matching entry", async () => {
    mockGet.mockResolvedValue([
      { marketHashName: "AK-47 | Redline (Field-Tested)", rarityColor: "#8847ff" },
      { marketHashName: "AWP | Asiimov (Field-Tested)", rarityColor: "#eb4b4b" },
    ]);

    await removeFromWatchlist("AK-47 | Redline (Field-Tested)");

    expect(mockSet).toHaveBeenCalledWith("watchlist:v1", [
      { marketHashName: "AWP | Asiimov (Field-Tested)", rarityColor: "#eb4b4b" },
    ]);
  });
});
```

- [ ] **Step 4: Run the tests to verify they fail**

Run: `npm test -- lib/watchlistStore.test.ts`
Expected: FAIL — `Cannot find module './watchlistStore'` (or similar), because `lib/watchlistStore.ts` doesn't exist yet.

- [ ] **Step 5: Implement `lib/watchlistStore.ts`**

```ts
import { Redis } from "@upstash/redis";

export interface WatchlistEntry {
  marketHashName: string;
  rarityColor: string;
}

const WATCHLIST_KEY = "watchlist:v1";

function getClient(): Redis {
  return Redis.fromEnv();
}

export async function getWatchlist(): Promise<WatchlistEntry[]> {
  const client = getClient();
  const list = await client.get<WatchlistEntry[]>(WATCHLIST_KEY);
  return list ?? [];
}

export async function addToWatchlist(entry: WatchlistEntry): Promise<void> {
  const client = getClient();
  const list = await getWatchlist();
  if (list.some((existing) => existing.marketHashName === entry.marketHashName)) {
    return;
  }
  await client.set(WATCHLIST_KEY, [...list, entry]);
}

export async function removeFromWatchlist(marketHashName: string): Promise<void> {
  const client = getClient();
  const list = await getWatchlist();
  await client.set(
    WATCHLIST_KEY,
    list.filter((entry) => entry.marketHashName !== marketHashName)
  );
}
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npm test -- lib/watchlistStore.test.ts`
Expected: all 5 tests PASS.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json lib/watchlistStore.ts lib/watchlistStore.test.ts .env.local.example
git commit -m "feat: add Redis-backed watchlist store"
```

---

### Task 2: Skin catalog search

**Files:**
- Create: `lib/catalog.ts`
- Test: `lib/catalog.test.ts`

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces: `CatalogEntry` type (`{ marketHashName: string; displayName: string; rarityColor: string }`) and `searchCatalog(query: string): Promise<CatalogEntry[]>` from `lib/catalog.ts` — throws on a non-ok catalog fetch (never returns a result for that case); returns `[]` for a blank/whitespace query without fetching. Consumed by Task 3's `/api/search-skins` route.

- [ ] **Step 1: Write the failing tests**

Create `lib/catalog.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from "vitest";
import { searchCatalog } from "./catalog";

describe("searchCatalog", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("returns an empty array for a blank query without calling fetch", async () => {
    global.fetch = vi.fn();

    const result = await searchCatalog("   ");

    expect(result).toEqual([]);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("filters entries by case-insensitive substring match and maps the expected fields", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        { market_hash_name: "AK-47 | Redline (Field-Tested)", rarity: { color: "#8847ff" } },
        { market_hash_name: "AWP | Asiimov (Field-Tested)", rarity: { color: "#eb4b4b" } },
      ],
    }) as unknown as typeof fetch;

    const result = await searchCatalog("redline");

    expect(result).toEqual([
      {
        marketHashName: "AK-47 | Redline (Field-Tested)",
        displayName: "AK-47 | Redline (Field-Tested)",
        rarityColor: "#8847ff",
      },
    ]);
  });

  it("falls back to a default rarity color when the entry has none", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ market_hash_name: "AK-47 | Redline (Field-Tested)" }],
    }) as unknown as typeof fetch;

    const result = await searchCatalog("redline");

    expect(result[0].rarityColor).toBe("#B0C3D9");
  });

  it("limits results to 8 matches", async () => {
    const manyEntries = Array.from({ length: 12 }, (_, i) => ({
      market_hash_name: `Test Skin ${i} (Field-Tested)`,
      rarity: { color: "#4b69ff" },
    }));
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => manyEntries,
    }) as unknown as typeof fetch;

    const result = await searchCatalog("test skin");

    expect(result).toHaveLength(8);
  });

  it("throws when the catalog fetch response is not ok", async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 503 }) as unknown as typeof fetch;

    await expect(searchCatalog("redline")).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- lib/catalog.test.ts`
Expected: FAIL — `Cannot find module './catalog'` (or similar), because `lib/catalog.ts` doesn't exist yet.

- [ ] **Step 3: Implement `lib/catalog.ts`**

```ts
export interface CatalogEntry {
  marketHashName: string;
  displayName: string;
  rarityColor: string;
}

interface RawCatalogEntry {
  market_hash_name?: string;
  rarity?: { color?: string };
}

const CATALOG_URL =
  "https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/skins_not_grouped.json";
const DEFAULT_RARITY_COLOR = "#B0C3D9";
const MAX_RESULTS = 8;

export async function searchCatalog(query: string): Promise<CatalogEntry[]> {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) {
    return [];
  }

  const response = await fetch(CATALOG_URL, { next: { revalidate: 86400 } });
  if (!response.ok) {
    throw new Error(`catalog fetch failed with status ${response.status}`);
  }

  const data = (await response.json()) as RawCatalogEntry[];
  const lowerQuery = trimmedQuery.toLowerCase();

  const matches: CatalogEntry[] = [];
  for (const entry of data) {
    if (!entry.market_hash_name) continue;
    if (!entry.market_hash_name.toLowerCase().includes(lowerQuery)) continue;
    matches.push({
      marketHashName: entry.market_hash_name,
      displayName: entry.market_hash_name,
      rarityColor: entry.rarity?.color ?? DEFAULT_RARITY_COLOR,
    });
    if (matches.length >= MAX_RESULTS) break;
  }

  return matches;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- lib/catalog.test.ts`
Expected: all 5 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/catalog.ts lib/catalog.test.ts
git commit -m "feat: add ByMykel catalog search"
```

---

### Task 3: API routes

**Files:**
- Create: `app/api/search-skins/route.ts`
- Create: `app/api/watchlist/route.ts`

**Interfaces:**
- Consumes: `searchCatalog` from `@/lib/catalog` (Task 2); `getWatchlist`, `addToWatchlist`, `removeFromWatchlist`, `WatchlistEntry` from `@/lib/watchlistStore` (Task 1); `getPriceOverview` from `@/lib/steam` (already exists from v1, unmodified).
- Produces: `GET /api/search-skins?q=<text>` → `{ results: CatalogEntry[], error: boolean }`. `GET /api/watchlist` → `{ items: Array<{ marketHashName: string; rarityColor: string; price: PriceOverviewResult }>, error: boolean }`. `POST /api/watchlist` with body `{ marketHashName: string; rarityColor: string }` → `{ success: boolean }`. `DELETE /api/watchlist` with body `{ marketHashName: string }` → `{ success: boolean }`. Consumed by Task 5's `SkinSearch` and Task 6's `WatchlistTable`/`app/page.tsx`.

- [ ] **Step 1: Create `app/api/search-skins/route.ts`**

```ts
import { searchCatalog } from "@/lib/catalog";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";

  try {
    const results = await searchCatalog(query);
    return Response.json({ results, error: false });
  } catch {
    return Response.json({ results: [], error: true });
  }
}
```

- [ ] **Step 2: Create `app/api/watchlist/route.ts`**

```ts
import { getWatchlist, addToWatchlist, removeFromWatchlist } from "@/lib/watchlistStore";
import { getPriceOverview } from "@/lib/steam";

export async function GET() {
  try {
    const entries = await getWatchlist();
    const items = await Promise.all(
      entries.map(async (entry) => ({
        marketHashName: entry.marketHashName,
        rarityColor: entry.rarityColor,
        price: await getPriceOverview(entry.marketHashName),
      }))
    );
    return Response.json({ items, error: false });
  } catch {
    return Response.json({ items: [], error: true });
  }
}

export async function POST(request: Request) {
  try {
    const { marketHashName, rarityColor } = (await request.json()) as {
      marketHashName: string;
      rarityColor: string;
    };
    await addToWatchlist({ marketHashName, rarityColor });
    return Response.json({ success: true });
  } catch {
    return Response.json({ success: false }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { marketHashName } = (await request.json()) as { marketHashName: string };
    await removeFromWatchlist(marketHashName);
    return Response.json({ success: true });
  } catch {
    return Response.json({ success: false }, { status: 500 });
  }
}
```

- [ ] **Step 3: Verify the build passes**

Run: `npm run build`
Expected: `Compiled successfully`, exit code 0.

- [ ] **Step 4: Manually verify `/api/search-skins` against the real, public ByMykel catalog**

Run (in background or a separate terminal): `npm run dev`
Then: `curl -s "http://localhost:3000/api/search-skins?q=redline"`
Expected: JSON with `"error":false` and a non-empty `results` array containing at least one entry whose `marketHashName` includes "Redline".

- [ ] **Step 5: Manually verify `/api/watchlist` degrades gracefully without real Upstash credentials**

Since this environment has no real Upstash credentials configured (per the plan's Global Constraints), this is expected to exercise the graceful-failure path, not the happy path:
Run: `curl -s http://localhost:3000/api/watchlist`
Expected: JSON `{"items":[],"error":true}` — NOT a raw 500 HTML error page or an unhandled exception. This confirms the try/catch degrades gracefully; it does not confirm the happy path (that requires real credentials, deferred to Task 7's documented follow-up).
Stop the dev server afterward.

- [ ] **Step 6: Commit**

```bash
git add app/api/search-skins/route.ts app/api/watchlist/route.ts
git commit -m "feat: add search-skins and watchlist API routes"
```

---

### Task 4: Visual design tokens, fonts, and global styles

**Files:**
- Modify: `app/layout.tsx`
- Create: `app/globals.css`

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces: CSS custom properties (`--color-bg`, `--color-surface`, `--color-border`, `--color-text`, `--color-text-muted`, `--rarity-consumer`, `--rarity-milspec`, `--rarity-restricted`, `--rarity-classified`, `--rarity-covert`, `--rarity-gold`, `--font-display`, `--font-body`, `--font-mono`) and CSS classes (`.page`, `.page-header`, `.page-title`, `.sync-indicator`, `.sync-dot`, `.search`, `.search-input`, `.search-dropdown`, `.search-result`, `.search-result-name`, `.search-add-button`, `.search-empty`, `.watchlist-row`, `.watchlist-name`, `.watchlist-price`, `.watchlist-remove`, `.watchlist-empty`, `.watchlist-sync-note`) — consumed by Task 5 (`SkinSearch`) and Task 6 (`WatchlistTable`, `app/page.tsx`).

- [ ] **Step 1: Replace `app/layout.tsx`**

```tsx
import type { ReactNode } from "react";
import { Chakra_Petch, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const chakraPetch = Chakra_Petch({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-display",
});
const inter = Inter({ subsets: ["latin"], variable: "--font-body" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata = {
  title: "CS Price Tracker",
  description: "Precio actual de skins de CS2 que me interesan",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${chakraPetch.variable} ${inter.variable} ${jetbrainsMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 2: Create `app/globals.css`**

```css
:root {
  --color-bg: #14161a;
  --color-surface: #1c1f26;
  --color-border: #2a2e37;
  --color-text: #e8e6e1;
  --color-text-muted: #9a9ca3;

  --rarity-consumer: #b0c3d9;
  --rarity-milspec: #4b69ff;
  --rarity-restricted: #8847ff;
  --rarity-classified: #d32ce6;
  --rarity-covert: #eb4b4b;
  --rarity-gold: #e4ae39;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-body), sans-serif;
}

.page {
  max-width: 720px;
  margin: 0 auto;
  padding: 2rem 1.5rem 4rem;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.5rem;
}

.page-title {
  font-family: var(--font-display), sans-serif;
  font-weight: 600;
  font-size: 1.5rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  margin: 0;
}

.sync-indicator {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.sync-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--rarity-milspec);
  animation: pulse 2s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .sync-dot {
    animation: none;
  }
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.search {
  position: relative;
  margin-bottom: 2rem;
}

.search-input {
  width: 100%;
  padding: 0.75rem 1rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  color: var(--color-text);
  font-family: var(--font-display), sans-serif;
  font-size: 1rem;
}

.search-input:focus-visible {
  outline: 2px solid var(--rarity-milspec);
  outline-offset: 2px;
}

.search-dropdown {
  position: absolute;
  top: calc(100% + 0.5rem);
  left: 0;
  right: 0;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  overflow: hidden;
  z-index: 10;
}

.search-result {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.6rem 1rem;
  border-left: 3px solid transparent;
}

.search-result-name {
  font-family: var(--font-body), sans-serif;
}

.search-add-button {
  background: none;
  border: 1px solid var(--color-border);
  color: var(--color-text);
  border-radius: 4px;
  padding: 0.25rem 0.6rem;
  cursor: pointer;
  font-family: var(--font-body), sans-serif;
}

.search-add-button:focus-visible {
  outline: 2px solid var(--rarity-milspec);
  outline-offset: 2px;
}

.search-empty {
  padding: 0.75rem 1rem;
  color: var(--color-text-muted);
  font-size: 0.9rem;
}

.watchlist-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--color-surface);
  border-left: 4px solid transparent;
  border-radius: 4px;
  padding: 0.9rem 1rem;
  margin-bottom: 0.6rem;
  animation: fade-in 0.2s ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .watchlist-row {
    animation: none;
  }
}

@keyframes fade-in {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}

.watchlist-name {
  font-family: var(--font-body), sans-serif;
}

.watchlist-price {
  font-family: var(--font-mono), monospace;
}

.watchlist-remove {
  background: none;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  font-size: 1rem;
  padding: 0.25rem 0.5rem;
}

.watchlist-remove:hover,
.watchlist-remove:focus-visible {
  color: var(--rarity-covert);
  outline: 2px solid var(--rarity-covert);
  outline-offset: 2px;
}

.watchlist-empty {
  color: var(--color-text-muted);
  padding: 1.5rem 0;
  text-align: center;
}

.watchlist-sync-note {
  margin-top: 1rem;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}
```

- [ ] **Step 3: Verify the build passes**

Run: `npm run build`
Expected: `Compiled successfully`, exit code 0.

- [ ] **Step 4: Manually spot-check the fonts and tokens are wired**

Run (in background or a separate terminal): `npm run dev`
Then: `curl -s http://localhost:3000 | grep -o "font-display\|var(--color-bg)" `
This is a structural check (confirms the CSS variables are referenced), not a substitute for viewing the page — full visual confirmation happens once the user opens the deployed page in a browser (no browser-automation tool is available in this environment to take a screenshot).
Stop the dev server afterward.

- [ ] **Step 5: Commit**

```bash
git add app/layout.tsx app/globals.css
git commit -m "feat: add visual design tokens, fonts, and global styles"
```

---

### Task 5: Skin search component

**Files:**
- Create: `app/components/SkinSearch.tsx`

**Interfaces:**
- Consumes: `GET /api/search-skins?q=` and `POST /api/watchlist` (Task 3); CSS classes from `app/globals.css` (Task 4): `.search`, `.search-input`, `.search-dropdown`, `.search-result`, `.search-result-name`, `.search-add-button`, `.search-empty`.
- Produces: default-exported `SkinSearch` React Client Component (no props), dispatches a `window` `"watchlist:changed"` event after a successful add — consumed by Task 6's `WatchlistTable`, which listens for that event to refresh. Rendered by Task 6's `app/page.tsx`.

- [ ] **Step 1: Create `app/components/SkinSearch.tsx`**

```tsx
"use client";

import { useEffect, useRef, useState } from "react";

interface SearchResult {
  marketHashName: string;
  displayName: string;
  rarityColor: string;
}

interface SearchResponse {
  results: SearchResult[];
  error: boolean;
}

export default function SkinSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searchError, setSearchError] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setIsOpen(false);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      const response = await fetch(`/api/search-skins?q=${encodeURIComponent(query)}`);
      const data = (await response.json()) as SearchResponse;
      setResults(data.results);
      setSearchError(data.error);
      setIsOpen(true);
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  async function handleAdd(result: SearchResult) {
    await fetch("/api/watchlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        marketHashName: result.marketHashName,
        rarityColor: result.rarityColor,
      }),
    });
    window.dispatchEvent(new Event("watchlist:changed"));
    setQuery("");
    setIsOpen(false);
  }

  return (
    <div className="search">
      <input
        type="text"
        className="search-input"
        placeholder="Buscar skin para agregar..."
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {isOpen && (
        <div className="search-dropdown">
          {searchError ? (
            <p className="search-empty">No se pudo buscar ahora.</p>
          ) : results.length === 0 ? (
            <p className="search-empty">No se encontraron skins con ese nombre.</p>
          ) : (
            results.map((result) => (
              <div
                key={result.marketHashName}
                className="search-result"
                style={{ borderLeftColor: result.rarityColor }}
              >
                <span className="search-result-name">{result.displayName}</span>
                <button type="button" className="search-add-button" onClick={() => handleAdd(result)}>
                  Agregar
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify the build passes**

Run: `npm run build`
Expected: `Compiled successfully`, exit code 0. (This component isn't rendered anywhere yet — Task 6 wires it into `app/page.tsx` — so this step only confirms it compiles standalone with no type errors.)

- [ ] **Step 3: Commit**

```bash
git add app/components/SkinSearch.tsx
git commit -m "feat: add SkinSearch component"
```

---

### Task 6: Watchlist table, page rewire, and v1 cleanup

**Files:**
- Create: `app/components/WatchlistTable.tsx`
- Modify: `app/page.tsx`
- Delete: `config/watchlist.json`, `lib/watchlist.ts`, `lib/watchlist.test.ts`

**Interfaces:**
- Consumes: `getWatchlist`, `WatchlistEntry` from `@/lib/watchlistStore` (Task 1); `getPriceOverview`, `PriceOverviewResult` from `@/lib/steam` (unchanged from v1); `GET`/`DELETE /api/watchlist` (Task 3); default-exported `SkinSearch` (Task 5); CSS classes from `app/globals.css` (Task 4): `.page`, `.page-header`, `.page-title`, `.sync-indicator`, `.sync-dot`, `.watchlist-row`, `.watchlist-name`, `.watchlist-price`, `.watchlist-remove`, `.watchlist-empty`, `.watchlist-sync-note`.
- Produces: the rendered page — no other task consumes this.

- [ ] **Step 1: Create `app/components/WatchlistTable.tsx`**

```tsx
"use client";

import { useCallback, useEffect, useState } from "react";

export interface WatchlistItemView {
  marketHashName: string;
  rarityColor: string;
  price: {
    success: boolean;
    lowestPrice?: string;
    medianPrice?: string;
    volume?: string;
  };
}

interface WatchlistResponse {
  items: WatchlistItemView[];
  error: boolean;
}

export interface WatchlistTableProps {
  initialItems: WatchlistItemView[];
  initialLoadError: boolean;
}

export default function WatchlistTable({ initialItems, initialLoadError }: WatchlistTableProps) {
  const [items, setItems] = useState<WatchlistItemView[]>(initialItems);
  const [loadError, setLoadError] = useState(initialLoadError);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/watchlist");
    const data = (await response.json()) as WatchlistResponse;
    setLoadError(data.error);
    setItems(data.items);
  }, []);

  useEffect(() => {
    window.addEventListener("watchlist:changed", refresh);
    return () => window.removeEventListener("watchlist:changed", refresh);
  }, [refresh]);

  async function handleRemove(marketHashName: string) {
    await fetch("/api/watchlist", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marketHashName }),
    });
    setItems((current) => current.filter((item) => item.marketHashName !== marketHashName));
  }

  if (loadError) {
    return <p className="watchlist-empty">No se pudo cargar tu lista guardada, probá de nuevo.</p>;
  }

  if (items.length === 0) {
    return <p className="watchlist-empty">Buscá un skin arriba para empezar a trackearlo.</p>;
  }

  return (
    <div>
      {items.map((item) => (
        <div
          key={item.marketHashName}
          className="watchlist-row"
          style={{ borderLeftColor: item.rarityColor }}
        >
          <span className="watchlist-name">{item.marketHashName}</span>
          <span className="watchlist-price">
            {item.price.success && item.price.lowestPrice ? item.price.lowestPrice : "no disponible"}
          </span>
          <button
            type="button"
            className="watchlist-remove"
            onClick={() => handleRemove(item.marketHashName)}
            aria-label={`Quitar ${item.marketHashName}`}
          >
            –
          </button>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Replace `app/page.tsx`**

```tsx
import WatchlistTable, { WatchlistItemView } from "@/app/components/WatchlistTable";
import SkinSearch from "@/app/components/SkinSearch";
import { getWatchlist } from "@/lib/watchlistStore";
import { getPriceOverview } from "@/lib/steam";

async function loadInitialItems(): Promise<{ items: WatchlistItemView[]; loadError: boolean }> {
  try {
    const entries = await getWatchlist();
    const items = await Promise.all(
      entries.map(async (entry) => ({
        marketHashName: entry.marketHashName,
        rarityColor: entry.rarityColor,
        price: await getPriceOverview(entry.marketHashName),
      }))
    );
    return { items, loadError: false };
  } catch {
    return { items: [], loadError: true };
  }
}

export default async function Home() {
  const { items, loadError } = await loadInitialItems();

  return (
    <main className="page">
      <div className="page-header">
        <h1 className="page-title">CS Price Tracker</h1>
        <span className="sync-indicator">
          <span className="sync-dot" aria-hidden="true" />
          sync ok
        </span>
      </div>
      <SkinSearch />
      <WatchlistTable initialItems={items} initialLoadError={loadError} />
      <p className="watchlist-sync-note">
        Los precios pueden tener hasta 10 minutos de antigüedad por cache.
      </p>
    </main>
  );
}
```

- [ ] **Step 3: Delete the v1 watchlist config files**

```bash
git rm config/watchlist.json lib/watchlist.ts lib/watchlist.test.ts
```

- [ ] **Step 4: Run the full test suite**

Run: `npm test`
Expected: all remaining tests pass (`lib/watchlistStore.test.ts`, `lib/catalog.test.ts`, `lib/steam.test.ts`) — `lib/watchlist.test.ts` is gone, so its tests no longer appear.

- [ ] **Step 5: Verify the build passes**

Run: `npm run build`
Expected: `Compiled successfully`, exit code 0.

- [ ] **Step 6: Manually verify the page's graceful-degradation state**

Run (in background or a separate terminal): `npm run dev`
Then: `curl -s http://localhost:3000`
Expected (since this environment has no real Upstash credentials — per the plan's Global Constraints): the HTML contains `No se pudo cargar tu lista guardada, probá de nuevo.` — confirming `loadInitialItems()`'s catch path renders the explicit error state instead of crashing the page or silently showing an empty list. Also confirm the HTML contains `Buscar skin para agregar...` (the search input's placeholder) and the page title `CS Price Tracker`.
Stop the dev server afterward.

If real Upstash credentials become available later (see Task 7), this same check should instead show either tracked rows or the "Buscá un skin arriba..." empty state (not the error state) — note this distinction in the report so a future reviewer isn't confused about which state is expected in which environment.

- [ ] **Step 7: Commit**

```bash
git add app/components/WatchlistTable.tsx app/page.tsx
git commit -m "feat: wire watchlist table into the page and remove v1 static config"
```

---

### Task 7: README update

**Files:**
- Modify: `README.md`

**Interfaces:**
- Consumes: nothing (documents Tasks 1–6's outcome).
- Produces: nothing consumed by other tasks — this is the last task.

- [ ] **Step 1: Replace the "Editar la watchlist" and "Deploy" sections of `README.md`**

Replace the existing "## Editar la watchlist" section with:

```md
## Agregar o quitar skins

Usá el buscador en la página: escribí el nombre de un skin, elegí de los resultados y hacé click en "Agregar". Para quitar uno, hacé click en el botón "–" de su fila. La lista se guarda en Redis (Upstash), así que es la misma entrando desde cualquier dispositivo.
```

Replace the existing "## Deploy (Vercel, free tier)" section with:

```md
## Deploy (Vercel, free tier)

1. Crear una base de datos Redis gratis en https://upstash.com (tier gratuito).
2. Copiar `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` desde el dashboard de Upstash.
3. Subir este repo a GitHub.
4. En https://vercel.com, "Add New Project" → importar el repo.
5. En la configuración del proyecto en Vercel, agregar las dos variables de entorno del paso 2.
6. Deploy. La URL pública queda accesible desde cualquier lado, con tu lista persistida en Redis.

### Desarrollo local con Redis real

Copiar `.env.local.example` a `.env.local` y completar las dos variables con las credenciales de Upstash del paso 1-2 de arriba. Sin esto, `npm run dev` sigue funcionando pero la página muestra "no se pudo cargar tu lista guardada" (degradación esperada, no un error del código).

### Migrar los skins de v1

v1 traía "AK-47 | Redline (Field-Tested)" y "AWP | Asiimov (Field-Tested)" hardcodeados en `config/watchlist.json` (ya eliminado). Si querés conservarlos, agregalos de nuevo a mano una vez con el buscador de la página tras el deploy — no hay script de migración automática para dos valores.
```

- [ ] **Step 2: Verify the referenced env var names match the code**

Run: `grep -r "UPSTASH_REDIS_REST" README.md .env.local.example`
Expected: both files show the same two variable names, `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: document catalog search, Redis persistence, and updated deploy steps"
```
