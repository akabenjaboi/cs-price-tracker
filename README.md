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

## Agregar o quitar skins

Usá el buscador en la página: escribí el nombre de un skin, elegí de los resultados y hacé click en "Agregar". Para quitar uno, hacé click en el botón "–" de su fila. La lista se guarda en Redis (Upstash), así que es la misma entrando desde cualquier dispositivo.

## Deploy (Vercel, free tier)

1. Crear una base de datos Redis gratis en https://upstash.com (tier gratuito).
2. Copiar `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` desde el dashboard de Upstash.
3. Subir este repo a GitHub.
4. En https://vercel.com, "Add New Project" → importar el repo.
5. En la configuración del proyecto en Vercel, agregar las dos variables de entorno del paso 2.
6. Deploy. La URL pública queda accesible desde cualquier lado, con tu lista persistida en Redis.

### Desarrollo local con Redis real

Copiar `.env.local.example` a `.env.local` y completar las dos variables con las credenciales de Upstash del paso 1-2 de arriba. Sin esto, `npm run dev` sigue funcionando pero la página muestra "no se pudo cargar tu lista guardada" (degradación esperada, no un error del código).

### Migrar los skins de v1

v1 traía "AK-47 | Redline (Field-Tested)" y "AWP | Asiimov (Field-Tested)" hardcodeados en `config/watchlist.json` (ya eliminado). Si querés conservarlos, agregalos de nuevo a mano una vez con el buscador de la página tras el deploy — no hay script de migración automática para dos valores.
