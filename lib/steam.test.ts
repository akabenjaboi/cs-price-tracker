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

  it("returns success:true with lowestPrice undefined when Steam omits lowest_price", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, volume: "3" }),
    }) as unknown as typeof fetch;

    const result = await getPriceOverview("AK-47 | Redline (Field-Tested)");

    expect(result).toEqual({ success: true, volume: "3" });
    expect(result.lowestPrice).toBeUndefined();
  });
});
