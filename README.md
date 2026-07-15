# CS Price Tracker

Página simple que muestra el precio actual de una lista de skins de CS2, leyendo el endpoint público `priceoverview` de Steam Community Market. Ver `BRIEF.md`, `RESEARCH.md` y `docs/superpowers/specs/2026-07-14-cs-price-tracker-design.md` para el contexto y diseño completos.

## Desarrollo local

```bash
npm install
npm run dev
```

Abrir http://localhost:3000

## Tests

```bash
npm test
```

## Editar la watchlist

Editar `config/watchlist.json`, agregando o quitando entradas con:

- `marketHashName`: nombre exacto del item tal como aparece en Steam Market.
- `displayName`: nombre a mostrar en la tabla.
- `currency` (opcional): código de moneda de Steam. Si se omite, se usa `1` (USD).

## Deploy (Vercel, free tier)

1. Subir este repo a GitHub.
2. En https://vercel.com, "Add New Project" → importar el repo.
3. Vercel detecta Next.js automáticamente — no se necesitan variables de entorno para v1.
4. Deploy. La URL pública queda accesible desde cualquier lado.
