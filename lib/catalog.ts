export interface CatalogEntry {
  marketHashName: string;
  displayName: string;
  rarityColor: string;
}

interface RawCatalogEntry {
  market_hash_name?: string;
  rarity?: { color?: string };
}

const CATALOG_URL =
  "https://raw.githubusercontent.com/ByMykel/CSGO-API/main/public/api/en/skins_not_grouped.json";
const DEFAULT_RARITY_COLOR = "#B0C3D9";
const MAX_RESULTS = 8;

export async function searchCatalog(query: string): Promise<CatalogEntry[]> {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) {
    return [];
  }

  const response = await fetch(CATALOG_URL, { next: { revalidate: 86400 } });
  if (!response.ok) {
    throw new Error(`catalog fetch failed with status ${response.status}`);
  }

  const data = (await response.json()) as RawCatalogEntry[];
  const lowerQuery = trimmedQuery.toLowerCase();

  const matches: CatalogEntry[] = [];
  for (const entry of data) {
    if (!entry.market_hash_name) continue;
    if (!entry.market_hash_name.toLowerCase().includes(lowerQuery)) continue;
    matches.push({
      marketHashName: entry.market_hash_name,
      displayName: entry.market_hash_name,
      rarityColor: entry.rarity?.color ?? DEFAULT_RARITY_COLOR,
    });
    if (matches.length >= MAX_RESULTS) break;
  }

  return matches;
}
