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
