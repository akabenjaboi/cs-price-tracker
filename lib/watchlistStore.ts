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
