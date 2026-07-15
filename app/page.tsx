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
          <span className="sync-dot" aria-hidden="true" style={loadError ? { background: "var(--rarity-covert)", animation: "none" } : undefined} />
          {loadError ? "sync error" : "sync ok"}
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
