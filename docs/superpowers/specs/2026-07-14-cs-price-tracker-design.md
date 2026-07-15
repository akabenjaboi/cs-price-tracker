# CS Price Tracker — v1 Design

Fecha: 2026-07-14
Estado: Aprobado para implementación (writing-plans es el siguiente paso)

## Contexto

Ver `BRIEF.md` (idea inicial) y `RESEARCH.md` (investigación de fuentes de datos). Este documento cubre el diseño de **v1**, deliberadamente acotado: solo precio actual, sin histórico ni alertas. El histórico con recolección periódica (scheduler + BD), que BRIEF.md menciona como objetivo eventual, queda fuera de alcance y se diseñará como v2 una vez validada esta primera versión.

## Alcance de v1

- Mostrar el **precio actual** de una lista fija de skins/armas de CS2 que le interesan al usuario.
- **Sin histórico**, sin alertas, sin base de datos, sin scheduler.
- **Sin buscador ni UI de gestión** de la lista: la watchlist es un archivo de config que el usuario edita a mano.
- **Una sola fuente de datos**: el endpoint público `priceoverview` de Steam Community Market (sin login). Skinport u otras fuentes de cruce quedan fuera de v1 — RESEARCH.md dejó pendiente verificar el ToS de reuso de datos de Skinport, y no se quiere ese bloqueo abierto en v1.
- **Uso personal**: pensado para que lo use el propio usuario, no una audiencia pública con tráfico significativo.
- **Deploy gratuito, accesible desde cualquier lado** (no solo local): Next.js desplegado en Vercel (free tier).

## Arquitectura

Un único proyecto Next.js (App Router):

- **Página (`app/page.tsx`)** — Server Component. Lee la watchlist desde un archivo de config, pide el precio de cada skin, y renderiza una tabla: nombre, precio actual, hora de carga de esta vista (o "no disponible" si falló). Esa hora es la del render, no necesariamente la de la última consulta real a Steam — por la cache de 10 min (ver Flujo de datos), el dato mostrado puede tener hasta 10 minutos de antigüedad sin que la UI lo distinga explícitamente. Aceptable para v1; no se resuelve con más código porque no hay de dónde obtener el timestamp real del fetch cacheado sin agregar estado propio, que está fuera de alcance.
- **Sin API route propio.** El fetch a Steam ocurre server-side dentro del render de la página misma — no hace falta un endpoint HTTP separado para este alcance. Si en el futuro se necesita consumir los precios desde otro cliente (app móvil, script), se puede añadir entonces.
- **Sin base de datos.** El único estado persistente entre requests es la cache HTTP nativa de Next.js (ver Flujo de datos).
- **Deploy**: Vercel, free tier. No hay infraestructura adicional que mantener.

Justificación de Next.js/Vercel sobre las otras dos opciones consideradas (Cloudflare Workers + página estática, Node/Express en Render): el usuario no tenía preferencia de stack y eligió Next.js/Vercel por ser la opción más estándar/familiar, aceptando que trae más piezas (build de React) de las estrictamente necesarias para un alcance tan simple — trade-off consciente, no un descuido de diseño.

## Componentes

- **`config/watchlist.json`** — lista fija editada a mano:
  ```json
  [
    { "marketHashName": "AK-47 | Redline (Field-Tested)", "displayName": "AK-47 Redline FT" }
  ]
  ```
- **`lib/steam.ts`** — `getPriceOverview(marketHashName: string, currency?: number): Promise<PriceOverviewResult>`. `currency` es opcional, default `1` (USD) si el config no especifica uno por item. Arma la URL de `priceoverview` (`appid=730`, `market_hash_name` URL-encoded, `currency`), hace `fetch` con `next: { revalidate: 600 }` (cache nativa de Next.js, TTL 10 min por URL), parsea la respuesta `{success, lowest_price, median_price, volume}`.
- **`app/page.tsx`** — Server Component que lee `watchlist.json`, llama `getPriceOverview` por cada item, renderiza la tabla. Cada fila se resuelve de forma independiente (ver Manejo de errores).

## Flujo de datos

1. El usuario abre la página → Next.js renderiza el Server Component.
2. Por cada entrada de `watchlist.json`, se llama `getPriceOverview(marketHashName)`.
3. El `fetch` usa `next: { revalidate: 600 }` — Next.js cachea la respuesta 10 minutos, con la URL completa (que ya incluye `market_hash_name`) como key de cache. Esto evita que cada visita/refresh de la página genere una request nueva a Steam para el mismo item, respetando el rate limit reportado en RESEARCH.md.
4. Si `success: true`, se muestra `lowest_price` (y opcionalmente `median_price`/`volume` si están presentes).
5. Si la respuesta falla (error HTTP, timeout, o `success: false`), esa fila muestra "no disponible" — no afecta a las demás filas.

## Manejo de errores

- **Fallo por fila** (429, timeout, `success: false`, o `market_hash_name` con typo que Steam no reconoce): se trata de forma uniforme como "no disponible" para esa fila. Steam no distingue en la respuesta entre "rate limited" e "item inexistente", así que v1 no intenta diferenciarlos.
- **Fallo total de Steam**: mismo tratamiento aislado por fila — la página sigue renderizando aunque todas las filas queden en "no disponible".
- **Sin reintentos ni backoff automático** en v1. Si una fila falló, se reintenta recién en la próxima carga de página — que, gracias a la cache de 10 min, no golpea a Steam más seguido que eso de todas formas.
- **Sin validación previa** del config contra un catálogo real de items — un `market_hash_name` mal escrito simplemente aparece como "no disponible", detectable a simple vista por el usuario.

## Testing

Alcance acotado a lo que tiene lógica real:

- **Unit tests de `getPriceOverview`**: dado un `market_hash_name`, arma la URL correcta (appid, encoding, currency); dado un `fetch` mockeado con distintas respuestas (éxito, `success:false`, error HTTP, timeout), devuelve/maneja lo esperado.
- **Sin tests de integración contra Steam real** — es una dependencia externa con rate limits; se mockea el `fetch`.
- **Sin tests de UI/e2e** — la tabla es render estático de datos ya resueltos server-side; se verifica manualmente en el navegador antes de dar por terminada la v1.

## Fuera de alcance de v1 (explícitamente diferido)

- Histórico de precios (requiere BD + scheduler + decidir dónde correr ese scheduler separado de la cuenta/IP de Steam personal del usuario, por el riesgo que señaló RESEARCH.md).
- Alertas de precio.
- Cruce con Skinport u otras fuentes de terceros (pendiente verificar ToS de reuso).
- Buscador/UI de gestión de la watchlist.
- Soporte multi-usuario o consideraciones de tráfico público a escala.
