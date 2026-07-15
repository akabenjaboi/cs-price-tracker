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
