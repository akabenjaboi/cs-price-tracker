# CS Price Tracker v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single Next.js page that shows the current price of a fixed, user-edited list of CS2 skins, reading only from Steam's public `priceoverview` endpoint.

**Architecture:** One Next.js (App Router) project, no API route of its own, no database. `app/page.tsx` is a Server Component that reads `config/watchlist.json` and, for each item, calls `lib/steam.ts#getPriceOverview`, which fetches Steam's `priceoverview` endpoint with Next.js's native `fetch` cache (`revalidate: 600`) acting as the only "state" between requests.

**Tech Stack:** Next.js 15 (App Router) + React 19 + TypeScript, Vitest for unit tests, npm, deployed to Vercel (free tier).

## Global Constraints

- Single data source: Steam Community Market's public `priceoverview` endpoint (`appid=730`, no login). No Skinport, no other third-party source in v1.
- No database, no scheduler, no price history, no alerts — v1 is current price only.
- No API route separate from the page — the fetch to Steam happens server-side inside the page's render.
- Watchlist is a static, hand-edited config file — no search UI, no persistence of user edits.
- Default `currency` is `1` (USD) when a watchlist entry doesn't specify one.
- Cache TTL for Steam responses is 10 minutes (`next: { revalidate: 600 }`), to avoid hitting Steam's rate limit on every page load.
- Per-row failure isolation: if one skin's price fetch fails (HTTP error, `success:false`, network error), that row shows "no disponible" — it must never break the rest of the table. No retries/backoff in v1.
- No automated UI/e2e tests — the rendered table is verified manually. Automated tests are unit tests only, with `fetch` mocked.
- Displayed timestamp is the page's render time, not a guarantee of when Steam was actually last queried (due to the 10-minute cache).

---

### Task 1: Scaffold the Next.js project

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.mjs`
- Create: `next-env.d.ts`
- Create: `.gitignore`
- Create: `app/layout.tsx`
- Create: `app/page.tsx` (placeholder, replaced in Task 4)

**Interfaces:**
- Produces: a working Next.js dev/build setup that later tasks add files into (`lib/`, `config/`).

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "cs-price-tracker",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run"
  },
  "dependencies": {
    "next": "^15.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.14.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "typescript": "^5.5.0",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create `next.config.mjs`**

```js
/** @type {import('next').NextConfig} */
const nextConfig = {};

export default nextConfig;
```

- [ ] **Step 4: Create `next-env.d.ts`**

```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />

// NOTE: This file should not be edited
// see https://nextjs.org/docs/app/api-reference/config/typescript for more information.
```

- [ ] **Step 5: Create `.gitignore`**

```
node_modules
.next
.vercel
*.log
```

- [ ] **Step 6: Create `app/layout.tsx`**

```tsx
import type { ReactNode } from "react";

export const metadata = {
  title: "CS Price Tracker",
  description: "Precio actual de skins de CS2 que me interesan",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 7: Create placeholder `app/page.tsx`**

```tsx
export default function Home() {
  return <p>CS Price Tracker</p>;
}
```

- [ ] **Step 8: Install dependencies**

Run: `npm install`
Expected: completes with no errors, creates `node_modules/` and `package-lock.json`.

- [ ] **Step 9: Verify the build**

Run: `npm run build`
Expected: `Compiled successfully`, exit code 0.

- [ ] **Step 10: Verify the dev server renders the placeholder**

Run (in background or a separate terminal): `npm run dev`
Then: `curl -s http://localhost:3000 | grep "CS Price Tracker"`
Expected: the grep finds a match (the placeholder text is in the HTML).
Stop the dev server afterward.

- [ ] **Step 11: Commit**

```bash
git add package.json package-lock.json tsconfig.json next.config.mjs next-env.d.ts .gitignore app/layout.tsx app/page.tsx
git commit -m "chore: scaffold Next.js project"
```

---

### Task 2: Watchlist config and loader

**Files:**
- Create: `config/watchlist.json`
- Create: `lib/watchlist.ts`
- Test: `lib/watchlist.test.ts`
- Create: `vitest.config.ts`

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces: `WatchlistItem` type (`{ marketHashName: string; displayName: string; currency: number }`) and `loadWatchlist(): WatchlistItem[]`, both from `lib/watchlist.ts`, imported by Task 4's `app/page.tsx` as `@/lib/watchlist`.

- [ ] **Step 1: Create `vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
  },
});
```

- [ ] **Step 2: Create `config/watchlist.json`**

```json
[
  { "marketHashName": "AK-47 | Redline (Field-Tested)", "displayName": "AK-47 Redline FT" },
  { "marketHashName": "AWP | Asiimov (Field-Tested)", "displayName": "AWP Asiimov FT" }
]
```

- [ ] **Step 3: Write the failing test**

Create `lib/watchlist.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { loadWatchlist } from "./watchlist";

describe("loadWatchlist", () => {
  it("returns every configured item with its marketHashName and displayName intact", () => {
    const items = loadWatchlist();
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(typeof item.marketHashName).toBe("string");
      expect(typeof item.displayName).toBe("string");
    }
  });

  it("defaults currency to 1 (USD) when the config entry doesn't specify one", () => {
    const items = loadWatchlist();
    for (const item of items) {
      expect(item.currency).toBe(1);
    }
  });
});
```

- [ ] **Step 4: Run the test to verify it fails**

Run: `npm test -- lib/watchlist.test.ts`
Expected: FAIL — `Cannot find module './watchlist'` (or similar), because `lib/watchlist.ts` doesn't exist yet.

- [ ] **Step 5: Implement `lib/watchlist.ts`**

```ts
import watchlistData from "../config/watchlist.json";

export interface WatchlistItem {
  marketHashName: string;
  displayName: string;
  currency: number;
}

interface RawWatchlistEntry {
  marketHashName: string;
  displayName: string;
  currency?: number;
}

const DEFAULT_CURRENCY = 1;

export function loadWatchlist(): WatchlistItem[] {
  return (watchlistData as RawWatchlistEntry[]).map((entry) => ({
    marketHashName: entry.marketHashName,
    displayName: entry.displayName,
    currency: entry.currency ?? DEFAULT_CURRENCY,
  }));
}
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `npm test -- lib/watchlist.test.ts`
Expected: both tests PASS.

- [ ] **Step 7: Commit**

```bash
git add vitest.config.ts config/watchlist.json lib/watchlist.ts lib/watchlist.test.ts
git commit -m "feat: add watchlist config and loader"
```

---

### Task 3: Steam `priceoverview` client

**Files:**
- Create: `lib/steam.ts`
- Test: `lib/steam.test.ts`

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces: `PriceOverviewResult` type (`{ success: boolean; lowestPrice?: string; medianPrice?: string; volume?: string }`) and `getPriceOverview(marketHashName: string, currency?: number): Promise<PriceOverviewResult>`, both from `lib/steam.ts`, imported by Task 4's `app/page.tsx` as `@/lib/steam`. Also exports `buildPriceOverviewUrl(marketHashName: string, currency: number): string` for testability.

- [ ] **Step 1: Write the failing tests**

Create `lib/steam.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from "vitest";
import { buildPriceOverviewUrl, getPriceOverview } from "./steam";

describe("buildPriceOverviewUrl", () => {
  it("builds a priceoverview URL with appid 730, encoded market_hash_name, and currency", () => {
    const url = buildPriceOverviewUrl("AK-47 | Redline (Field-Tested)", 1);
    expect(url).toBe(
      "https://steamcommunity.com/market/priceoverview/?appid=730&market_hash_name=AK-47+%7C+Redline+%28Field-Tested%29&currency=1"
    );
  });
});

describe("getPriceOverview", () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("returns success with parsed prices when Steam responds with success:true", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        lowest_price: "$1.23",
        median_price: "$1.30",
        volume: "150",
      }),
    }) as unknown as typeof fetch;

    const result = await getPriceOverview("AK-47 | Redline (Field-Tested)");

    expect(result).toEqual({
      success: true,
      lowestPrice: "$1.23",
      medianPrice: "$1.30",
      volume: "150",
    });
  });

  it("returns success:false when Steam responds with success:false", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: false }),
    }) as unknown as typeof fetch;

    const result = await getPriceOverview("Item Inexistente");

    expect(result).toEqual({ success: false });
  });

  it("returns success:false when the HTTP response is not ok (e.g. rate limited)", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({}),
    }) as unknown as typeof fetch;

    const result = await getPriceOverview("AK-47 | Redline (Field-Tested)");

    expect(result).toEqual({ success: false });
  });

  it("returns success:false when fetch throws (network error/timeout)", async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error("network error"));

    const result = await getPriceOverview("AK-47 | Redline (Field-Tested)");

    expect(result).toEqual({ success: false });
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test -- lib/steam.test.ts`
Expected: FAIL — `Cannot find module './steam'` (or similar), because `lib/steam.ts` doesn't exist yet.

- [ ] **Step 3: Implement `lib/steam.ts`**

```ts
export interface PriceOverviewResult {
  success: boolean;
  lowestPrice?: string;
  medianPrice?: string;
  volume?: string;
}

interface RawPriceOverviewResponse {
  success?: boolean;
  lowest_price?: string;
  median_price?: string;
  volume?: string;
}

const STEAM_APP_ID = 730;

export function buildPriceOverviewUrl(marketHashName: string, currency: number): string {
  const params = new URLSearchParams({
    appid: String(STEAM_APP_ID),
    market_hash_name: marketHashName,
    currency: String(currency),
  });
  return `https://steamcommunity.com/market/priceoverview/?${params.toString()}`;
}

export async function getPriceOverview(
  marketHashName: string,
  currency = 1
): Promise<PriceOverviewResult> {
  try {
    const url = buildPriceOverviewUrl(marketHashName, currency);
    const response = await fetch(url, { next: { revalidate: 600 } });
    if (!response.ok) {
      return { success: false };
    }
    const data = (await response.json()) as RawPriceOverviewResponse;
    if (!data.success) {
      return { success: false };
    }
    return {
      success: true,
      lowestPrice: data.lowest_price,
      medianPrice: data.median_price,
      volume: data.volume,
    };
  } catch {
    return { success: false };
  }
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test -- lib/steam.test.ts`
Expected: all 4 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/steam.ts lib/steam.test.ts
git commit -m "feat: add Steam priceoverview client"
```

---

### Task 4: Render the price table

**Files:**
- Modify: `app/page.tsx` (replace Task 1's placeholder)

**Interfaces:**
- Consumes: `loadWatchlist()` and `WatchlistItem` from `@/lib/watchlist` (Task 2); `getPriceOverview()` and `PriceOverviewResult` from `@/lib/steam` (Task 3).
- Produces: the rendered page — no other task consumes this.

- [ ] **Step 1: Replace `app/page.tsx`**

```tsx
import { loadWatchlist } from "@/lib/watchlist";
import { getPriceOverview } from "@/lib/steam";

export default async function Home() {
  const watchlist = loadWatchlist();
  const rows = await Promise.all(
    watchlist.map(async (item) => ({
      item,
      price: await getPriceOverview(item.marketHashName, item.currency),
    }))
  );
  const loadedAt = new Date().toLocaleString("es-CL");

  return (
    <main>
      <h1>CS Price Tracker</h1>
      <p>
        Vista cargada: {loadedAt}. El precio puede tener hasta 10 minutos de
        antigüedad por cache.
      </p>
      <table>
        <thead>
          <tr>
            <th>Skin</th>
            <th>Precio actual</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ item, price }) => (
            <tr key={item.marketHashName}>
              <td>{item.displayName}</td>
              <td>{price.success ? price.lowestPrice : "no disponible"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
```

- [ ] **Step 2: Verify the build still passes**

Run: `npm run build`
Expected: `Compiled successfully`, exit code 0.

- [ ] **Step 3: Manually verify the rendered page**

Run (in background or a separate terminal): `npm run dev`
Then: `curl -s http://localhost:3000`
Expected: the HTML contains `AK-47 Redline FT`, `AWP Asiimov FT`, and either a price string or `no disponible` for each — confirming per-row rendering works whether or not Steam responds successfully from this network.
Also open `http://localhost:3000` in a browser and confirm the table renders readably.
Stop the dev server afterward.

- [ ] **Step 4: Commit**

```bash
git add app/page.tsx
git commit -m "feat: render current-price table on the home page"
```

---

### Task 5: README with local dev, testing, and deploy instructions

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: nothing (documents Tasks 1–4's outcome).
- Produces: nothing consumed by other tasks — this is the last task.

- [ ] **Step 1: Create `README.md`**

```md
# CS Price Tracker

Página simple que muestra el precio actual de una lista de skins de CS2, leyendo el endpoint público `priceoverview` de Steam Community Market. Ver `BRIEF.md`, `RESEARCH.md` y `docs/superpowers/specs/2026-07-14-cs-price-tracker-design.md` para el contexto y diseño completos.

## Desarrollo local

```bash
npm install
npm run dev
```

Abrir http://localhost:3000

## Tests

```bash
npm test
```

## Editar la watchlist

Editar `config/watchlist.json`, agregando o quitando entradas con:

- `marketHashName`: nombre exacto del item tal como aparece en Steam Market.
- `displayName`: nombre a mostrar en la tabla.
- `currency` (opcional): código de moneda de Steam. Si se omite, se usa `1` (USD).

## Deploy (Vercel, free tier)

1. Subir este repo a GitHub.
2. En https://vercel.com, "Add New Project" → importar el repo.
3. Vercel detecta Next.js automáticamente — no se necesitan variables de entorno para v1.
4. Deploy. La URL pública queda accesible desde cualquier lado.
```

- [ ] **Step 2: Verify the documented commands match `package.json`**

Run: `grep -E '"(dev|test)":' package.json`
Expected: shows `"dev": "next dev"` and `"test": "vitest run"`, matching what the README documents.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add README with dev, test, and deploy instructions"
```
