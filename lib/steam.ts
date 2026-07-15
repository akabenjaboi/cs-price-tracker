export interface PriceOverviewResult {
  success: boolean;
  lowestPrice?: string;
  medianPrice?: string;
  volume?: string;
}

interface RawPriceOverviewResponse {
  success?: boolean;
  lowest_price?: string;
  median_price?: string;
  volume?: string;
}

const STEAM_APP_ID = 730;

export function buildPriceOverviewUrl(marketHashName: string, currency: number): string {
  const params = new URLSearchParams({
    appid: String(STEAM_APP_ID),
    market_hash_name: marketHashName,
    currency: String(currency),
  });
  return `https://steamcommunity.com/market/priceoverview/?${params.toString()}`;
}

export async function getPriceOverview(
  marketHashName: string,
  currency = 1
): Promise<PriceOverviewResult> {
  try {
    const url = buildPriceOverviewUrl(marketHashName, currency);
    const response = await fetch(url, { next: { revalidate: 600 } });
    if (!response.ok) {
      return { success: false };
    }
    const data = (await response.json()) as RawPriceOverviewResponse;
    if (!data.success) {
      return { success: false };
    }
    return {
      success: true,
      lowestPrice: data.lowest_price,
      medianPrice: data.median_price,
      volume: data.volume,
    };
  } catch {
    return { success: false };
  }
}
