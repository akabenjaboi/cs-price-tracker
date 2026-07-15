import { loadWatchlist } from "@/lib/watchlist";
import { getPriceOverview } from "@/lib/steam";

export default async function Home() {
  const watchlist = loadWatchlist();
  const rows = await Promise.all(
    watchlist.map(async (item) => ({
      item,
      price: await getPriceOverview(item.marketHashName, item.currency),
    }))
  );
  const loadedAt = new Date().toLocaleString("es-CL");

  return (
    <main>
      <h1>CS Price Tracker</h1>
      <p>
        Vista cargada: {loadedAt}. El precio puede tener hasta 10 minutos de
        antigüedad por cache.
      </p>
      <table>
        <thead>
          <tr>
            <th>Skin</th>
            <th>Precio actual</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ item, price }) => (
            <tr key={item.marketHashName}>
              <td>{item.displayName}</td>
              <td>{price.success && price.lowestPrice ? price.lowestPrice : "no disponible"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
