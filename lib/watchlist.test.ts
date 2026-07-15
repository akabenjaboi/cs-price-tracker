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
