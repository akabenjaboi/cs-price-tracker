# CS Price Tracker v1.1 — Catálogo, buscador y diseño visual

Fecha: 2026-07-15
Estado: Aprobado para implementación (writing-plans es el siguiente paso)
Supersede en parte a: `docs/superpowers/specs/2026-07-14-cs-price-tracker-design.md` (v1)

## Contexto

v1 (ya en producción, PR #1) muestra el precio actual de una lista fija de skins editada a mano en `config/watchlist.json`, sin estilos. El usuario probó la página real y dio feedback concreto:

1. No sabía que la página ya consulta el precio en vivo a Steam (`priceoverview`) — pensó que los datos eran estáticos/hardcodeados, porque no había ninguna señal visual de "esto es en vivo" y la lista de solo 2 items reforzaba esa lectura.
2. Quiere poder agregar armas sin editar un JSON a mano — pidió específicamente conectar a una API de catálogo (mencionó CSFloat, que `RESEARCH.md` ya había descartado como fuente de *precio*, pero la necesidad real era un catálogo de *nombres*, no de precios).
3. La página no tiene ningún estilo — feedback directo de que debía usarse la skill de diseño frontend, que no se invocó durante v1.

Esta spec cubre la respuesta a los tres puntos: un buscador respaldado por un catálogo externo gratuito, persistencia server-side de la lista personal, y un rediseño visual intencional.

## Alcance de v1.1

- **Buscador de skins**: reemplaza la edición manual de `config/watchlist.json`. El catálogo de nombres viene de `ByMykel/CSGO-API` (dataset estático gratuito, sin key, sin rate limit — ver `RESEARCH.md` sección 6).
- **La fuente de precio no cambia**: sigue siendo únicamente `priceoverview` de Steam Community Market, vía el `lib/steam.ts` ya existente (sin modificaciones). El catálogo externo solo aporta nombres/rareza, nunca precio.
- **Persistencia server-side** de la lista personal (Upstash Redis / Vercel KV), para que sea la misma lista entrando desde cualquier dispositivo — ya no vive en un archivo de config del repo.
- **Sin autenticación**: la página sigue siendo de acceso abierto (decisión explícita del usuario) — cualquiera con la URL podría en teoría agregar/quitar items; riesgo aceptado dado el uso personal.
- **Rediseño visual completo** de la página (paleta, tipografía, layout) — ver sección de Diseño Visual.
- **Sigue sin histórico de precios ni alertas** — eso continúa fuera de alcance (ver v1 spec).

## Cambios respecto a las Global Constraints de v1

Estas dos constraints de la spec de v1 **ya no aplican** en v1.1:

- ~~"No API route separado de la página"~~ → v1.1 SÍ tiene API routes propias (`/api/watchlist`, `/api/search-skins`), necesarias para evitar CORS al agregar/quitar items desde el navegador y para leer/escribir la persistencia server-side.
- ~~"No hay base de datos"~~ → v1.1 SÍ tiene una capa de persistencia mínima (Redis/KV) para la lista de items trackeados. Sigue sin haber histórico de precios ni scheduler — la persistencia es solo de la lista de nombres, no de series de precios en el tiempo.

Todas las demás Global Constraints de v1 se mantienen sin cambios: fuente única de precio (Steam `priceoverview`), default `currency=1`, cache de 10 min vía `next: revalidate`, aislamiento de fallas por fila ("no disponible", nunca en blanco, sin reintentos), sin tests automáticos de UI.

## Arquitectura

- **`lib/catalog.ts`** — `searchCatalog(query: string): Promise<CatalogEntry[]>`. Descarga `skins_not_grouped.json` de ByMykel con `fetch(..., { next: { revalidate: 86400 } })` (24h — el catálogo cambia muy poco), filtra por substring case-insensitive contra el campo `market_hash_name` de cada entrada, devuelve máximo 8 resultados mapeados a `{ marketHashName: entry.market_hash_name, displayName: entry.market_hash_name, rarityColor: entry.rarity.color }` (mismo valor para `marketHashName` y `displayName` — no hay un "nombre corto" separado en el dataset; `rarityColor` es el hex literal que ya viene en `entry.rarity.color`, ej. `"#d32ce6"`).
- **`lib/watchlistStore.ts`** — capa sobre un cliente Redis (Upstash): `getWatchlist(): Promise<string[]>`, `addToWatchlist(marketHashName: string): Promise<void>` (no-op si ya existe), `removeFromWatchlist(marketHashName: string): Promise<void>`. La lista se guarda como un único array JSON bajo una clave fija (ej. `watchlist:v1`) — no hace falta ni un usuario ni un esquema relacional para un array de nombres.
- **`app/api/search-skins/route.ts`** — `GET ?q=<texto>`, llama a `searchCatalog`, devuelve JSON. Si el catálogo no responde, devuelve `{ results: [], error: true }` (nunca un 500 sin cuerpo).
- **`app/api/watchlist/route.ts`** — `GET` (lista + precio de cada item, reutilizando `getPriceOverview` de `lib/steam.ts` sin modificarlo), `POST { marketHashName }` (agrega), `DELETE { marketHashName }` (quita). Si Redis no responde, `GET` devuelve `{ items: [], error: true }` en vez de tirar un 500 crudo.
- **`app/page.tsx`** — Server Component: en el render inicial, llama a `getWatchlist()` + `getPriceOverview()` en paralelo (igual patrón que v1), pasa el resultado como prop inicial a un componente cliente.
- **`app/components/SkinSearch.tsx`** (Client Component) — input de búsqueda con debounce (~300ms), llama a `/api/search-skins`, muestra dropdown de resultados con swatch de color de rareza, botón "Agregar" por resultado que hace `POST /api/watchlist` y dispara un refresco de la tabla.
- **`app/components/WatchlistTable.tsx`** (Client Component) — recibe la lista inicial como prop, se re-sincroniza contra `GET /api/watchlist` tras cada mutación (agregar/quitar), renderiza filas con barra lateral de color de rareza y botón "quitar" que hace `DELETE /api/watchlist`.
- **Estilos**: CSS plano (sin librería nueva) en `app/globals.css`, usando custom properties para los tokens de diseño (colores, tipografías) definidos abajo.

## Diseño visual

Dirección basada en el propio sistema de rareza de CS2 (dato real, no decorativo — viene literal como `rarity.color` en el dataset de ByMykel), evitando los tres defaults genéricos de diseño con IA (crema+serif+terracota / negro+un-acento-ácido / broadsheet denso).

- **Paleta**: fondo `#14161A` (gunmetal oscuro, no negro puro), superficie/filas `#1C1F26`, texto principal `#E8E6E1`. Acentos = colores reales de rareza de CS2, aplicados por fila según el item: Consumer Grade `#B0C3D9`, Mil-Spec `#4B69FF`, Restricted `#8847FF`, Classified `#D32CE6`, Covert `#EB4B4B`, Contraband/dorado (cuchillos) `#E4AE39`.
- **Tipografía**: display condensada tipo HUD para título y buscador (Chakra Petch o Rajdhani, Google Fonts, uso moderado — solo título/input), cuerpo en una sans legible (Inter) para nombres de items, precios en monoespaciada (JetBrains Mono) para que los números queden alineados como en el propio Steam Market.
- **Layout**: sin hero genérico de marketing — el buscador es el elemento principal, arriba de todo (es la acción primaria de la herramienta). Debajo, la tabla de items trackeados con barra de color de rareza a la izquierda de cada fila, precio a la derecha en monoespaciada, botón "quitar" visible al hover. Un indicador pequeño de "sync" (punto con pulso sutil) cerca del título.
- **Firma/riesgo asumido**: la barra de color de rareza real por fila — la lista se lee de un vistazo como un inventario de CS2 para cualquier jugador, sin ser un adorno (encodea información real del item).
- **Motion**: mínimo — fade sutil al agregar un item a la tabla, pulso suave en el indicador de sync. Debe respetar `prefers-reduced-motion` (sin animación si el usuario lo tiene activado).
- **Calidad base**: responsive hasta mobile, foco de teclado visible en los controles interactivos (buscador, botones agregar/quitar).

## Componentes (resumen de archivos)

- `lib/catalog.ts` (nuevo)
- `lib/watchlistStore.ts` (nuevo)
- `app/api/search-skins/route.ts` (nuevo)
- `app/api/watchlist/route.ts` (nuevo)
- `app/components/SkinSearch.tsx` (nuevo, Client Component)
- `app/components/WatchlistTable.tsx` (nuevo, Client Component)
- `app/page.tsx` (modificado — orquesta los dos componentes de arriba)
- `app/globals.css` (nuevo — tokens de diseño + estilos)
- `config/watchlist.json`, `lib/watchlist.ts` (se retiran — reemplazados por `watchlistStore.ts`; ver "Migración" abajo)

## Flujo de datos

1. Carga de página: Server Component lee `getWatchlist()` (Redis) → llama `getPriceOverview()` por cada nombre en paralelo (mismo patrón v1, sin cambios en `lib/steam.ts`) → pasa el resultado inicial como prop a `WatchlistTable`.
2. Usuario escribe en el buscador → debounce → `GET /api/search-skins?q=...` → dropdown con resultados y su color de rareza real.
3. Usuario hace click en "Agregar" sobre un resultado → `POST /api/watchlist { marketHashName }` → Redis actualizado (dedupe si ya existía) → se refresca `WatchlistTable` (incluye pedir el precio del nuevo item vía `GET /api/watchlist`).
4. Usuario hace click en "quitar" en una fila → `DELETE /api/watchlist { marketHashName }` → Redis actualizado → la fila se quita de la vista.
5. Fallas de precio por fila: sin cambios respecto a v1 — aisladas, "no disponible", nunca en blanco, sin reintentos.

## Manejo de errores

- Búsqueda sin resultados: mensaje explícito "No se encontraron skins con ese nombre" en el dropdown, nunca un dropdown vacío sin explicación.
- Agregar un item ya presente en la lista: no-op silencioso (dedupe en `addToWatchlist`), no es un error.
- Catálogo de ByMykel inalcanzable: `/api/search-skins` devuelve `{ results: [], error: true }`; el buscador muestra "no se pudo buscar ahora", sin afectar el resto de la página.
- Redis inalcanzable: `/api/watchlist` (GET) devuelve `{ items: [], error: true }`; la página muestra un mensaje explícito ("no se pudo cargar tu lista guardada, probá de nuevo") en vez de romperse. Sin reintentos automáticos.
- Fallas de `POST`/`DELETE` contra Redis: se reportan como error puntual en la UI (ej. un mensaje breve), sin reintento automático — el usuario puede volver a intentar la acción manualmente.

## Testing

- Unit tests de `lib/catalog.ts#searchCatalog`: mockeando el `fetch` del catálogo, verificar filtrado por substring, case-insensitivity, límite de 8 resultados, y el caso de catálogo inalcanzable (`error: true`).
- Unit tests de `lib/watchlistStore.ts`: mockeando el cliente de Redis, verificar `getWatchlist`, `addToWatchlist` (incluyendo dedupe), `removeFromWatchlist`.
- Sin tests automáticos de UI/API routes (mismo criterio que v1) — verificación manual: buscar un skin, agregarlo, ver que aparece con precio, quitarlo, recargar la página y confirmar que la lista persiste (idealmente probado desde otro navegador/dispositivo, para confirmar que es persistencia real de servidor y no solo estado del cliente).

## Migración desde v1

`config/watchlist.json` y `lib/watchlist.ts` (y sus tests) se eliminan — quedan reemplazados por `watchlistStore.ts` respaldado en Redis. Los dos items que ya estaban hardcodeados (`AK-47 | Redline (Field-Tested)`, `AWP | Asiimov (Field-Tested)`) se insertan como valores iniciales en Redis durante el despliegue (un paso manual de "seed", no un script automático — no vale la pena una migración automatizada para dos valores).

## Fuera de alcance de v1.1 (explícitamente diferido)

- Histórico de precios y alertas (igual que v1).
- Autenticación/protección de acceso a la lista (decisión explícita: se deja abierta).
- Cruce con Skinport u otras fuentes de precio (pendiente ToS, igual que v1).
- Edición de cantidad/notas por item — solo agregar/quitar, sin metadata adicional.
