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
