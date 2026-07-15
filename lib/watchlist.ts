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
