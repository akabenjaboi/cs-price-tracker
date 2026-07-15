import { getWatchlist, addToWatchlist, removeFromWatchlist } from "@/lib/watchlistStore";
import { getPriceOverview } from "@/lib/steam";

export async function GET() {
  try {
    const entries = await getWatchlist();
    const items = await Promise.all(
      entries.map(async (entry) => ({
        marketHashName: entry.marketHashName,
        rarityColor: entry.rarityColor,
        price: await getPriceOverview(entry.marketHashName),
      }))
    );
    return Response.json({ items, error: false });
  } catch {
    return Response.json({ items: [], error: true });
  }
}

export async function POST(request: Request) {
  try {
    const { marketHashName, rarityColor } = (await request.json()) as {
      marketHashName: string;
      rarityColor: string;
    };
    await addToWatchlist({ marketHashName, rarityColor });
    return Response.json({ success: true });
  } catch {
    return Response.json({ success: false }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { marketHashName } = (await request.json()) as { marketHashName: string };
    await removeFromWatchlist(marketHashName);
    return Response.json({ success: true });
  } catch {
    return Response.json({ success: false }, { status: 500 });
  }
}
