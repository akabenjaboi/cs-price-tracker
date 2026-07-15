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
  const [removeError, setRemoveError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/watchlist");
    const data = (await response.json()) as WatchlistResponse;
    setLoadError(data.error);
    setItems(data.items);
    setRemoveError(null);
  }, []);

  useEffect(() => {
    window.addEventListener("watchlist:changed", refresh);
    return () => window.removeEventListener("watchlist:changed", refresh);
  }, [refresh]);

  async function handleRemove(marketHashName: string) {
    setRemoveError(null);
    const response = await fetch("/api/watchlist", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marketHashName }),
    });
    if (response.ok) {
      setItems((current) => current.filter((item) => item.marketHashName !== marketHashName));
    } else {
      setRemoveError("No se pudo quitar el item, probá de nuevo.");
    }
  }

  if (loadError) {
    return <p className="watchlist-empty">No se pudo cargar tu lista guardada, probá de nuevo.</p>;
  }

  if (items.length === 0) {
    return <p className="watchlist-empty">Buscá un skin arriba para empezar a trackearlo.</p>;
  }

  return (
    <div>
      {removeError && <p className="watchlist-empty">{removeError}</p>}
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
