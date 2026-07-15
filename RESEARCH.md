# RESEARCH.md — Fuentes de datos de precios CS2

Investigación en paralelo (3 agentes: Steam Community Market, APIs de terceros, abogado del diablo) + ronda de réplica, para responder la pregunta abierta de BRIEF.md sobre fuente de datos. Insumo para el brainstorm de Superpowers — no es la decisión de diseño final, es el research que la alimenta.

## Recomendación final (resumen)

**Fuente primaria: `priceoverview` de Steam Community Market (público, sin login) + Skinport API (`/v1/items`, `/v1/sales/history`) como cruce/respaldo.**
**No usar** el endpoint oficial `pricehistory` de Steam (requiere cuenta logueada) ni scraping HTML del historial (frágil). **No depender** de csgotrader.app como fuente única (endpoint no oficial de una extensión, puede desaparecer sin aviso) — usarlo solo como cruce opcional, nunca como base.

**Construir el propio histórico** guardando snapshots periódicos (cron) en una base de datos propia, en vez de esperar que un tercero provea series temporales finas gratis — ninguna fuente gratuita las ofrece.

**Condición no negociable antes de implementar:** correr el scheduler/cron desde una IP o cuenta distinta a la que el usuario usa para jugar/tradear en Steam (ver riesgo #2 abajo). Un contenedor gratuito (Oracle Cloud Free Tier, Fly.io free tier, un Raspberry Pi en otra red) resuelve esto sin romper el presupuesto ~0 — **el error no es el presupuesto, es compartir la IP con la cuenta personal**.

**Pendiente de verificar antes de comprometerse a Skinport:** su ToS de reuso/atribución de datos por terceros no pudo confirmarse (ver "Riesgo abierto" más abajo) — es un bloqueo real, no un detalle.

---

## 1. Steam Community Market (SCM)

### Endpoints

1. **`priceoverview`** — precio actual, público, sin login:
   ```
   GET https://steamcommunity.com/market/priceoverview/?market_hash_name=AK-47%20%7C%20Redline%20(Field-Tested)&appid=730&currency=1
   ```
   `appid=730` (CS2), `market_hash_name` URL-encoded, `currency` = código numérico Steam. Respuesta: `{success, lowest_price, median_price, volume}` (a veces faltan campos si hay poca actividad).

2. **`market/listings/{appid}/{market_hash_name}/render`** — público, sin login, órdenes de compra/venta activas (`start`, `count`, `currency`, `format=json`).

3. **Historial de precios** — dos vías, ambas descartadas como base:
   - `pricehistory` oficial: **requiere cookies de sesión** de una cuenta logueada (`steamLoginSecure` + `sessionid`). Sin esto no responde.
   - Alternativa "userless" (parsear el JS embebido en el HTML de la página pública de listado, ej. librería `scm-price-history`): técnicamente sin login, pero **frágil ante cambios de Valve en el rendering** — no hay contrato de API, solo estructura de página que puede cambiar sin aviso. Fija además la moneda a la de la sesión anónima.

### Rate limits (evidencia comunitaria, Valve no publica cifras oficiales)

- HTTP 429 por IP desde ~oct. 2022; bans temporales reportados (~6h) tras pocas transacciones ("half-dozen"), con el timer reiniciándose si se sigue excediendo durante el ban.
- IPs compartidas (CGNAT/VPN/oficina) lo disparan más rápido — el conteo es agregado por IP, no por cuenta.
- Regla empírica de la comunidad (ArchiSteamFarm): ~1 request/4s, cachear ≥10 min por item.

### ToS (Steam Subscriber Agreement, 4.C/4.D)

Prohíbe explícitamente "scripts, bots, macros u otros sistemas no controlados por humanos (Automation)" para interactuar con Steam. Enforcement combina detección automática + revisión humana; Valve no está obligado a avisar antes de restringir/terminar cuenta (9.C), sin reembolsos. No hay jurisprudencia/caso documentado de ban específicamente por *leer* precios (a diferencia de bots de trading/farming, donde sí hay ban waves masivos — ej. ~960k cuentas en marzo 2026). La cláusula es amplia; la aplicación práctica reportada para lectura pasiva parece limitarse, en el peor caso conocido, a rate-limit temporal por IP — pero es lectura de ToS + evidencia anecdótica, no garantía.

---

## 2. APIs de terceros

| Fuente | Costo | Requiere key | Da histórico | Da precio actual | Límites conocidos | Riesgo ToS |
|---|---|---|---|---|---|---|
| **Skinport** | Gratis | No (endpoints públicos) | Agregados (min/max/avg/median + volumen) en ventanas 24h/7d/30d/90d, **no** serie granular | Sí | 8 req/5min por grupo, caché 5min | **No confirmado** — ver riesgo abierto abajo |
| **CSFloat** | Gratis | Sí (casi todo) | No (solo referencia de precio SCM dentro del payload de listings) | Sí (listings, float, stickers) | No documentado formalmente | Doc "no oficial, reversed del browser" según la comunidad |
| **csgotrader.app** | Gratis | No | No, solo snapshot "latest" (agrega Buff163, Steam, CS.MONEY, Bitskins, Loot.farm, CSGO.tm, Skinport, CSGOEmpire, swap.gg, CSGOEXO) | Sí | Sin SLA — endpoint interno de una extensión de navegador reutilizado de facto | Uso "de facto", puede desaparecer sin aviso |
| **Pricempire** | Trial 100 llamadas; Standard $99.90/mes (sin histórico); Enterprise $199.90/mes (con histórico) | Sí | Solo en plan pago Enterprise | Sí | Agrega 56 marketplaces | Comercial formal, fuera de presupuesto ~0 |
| **SteamAnalyst** | Free tier para "proyectos personales" (1 fuente de precio) | Sí | Mencionan "price history charts", alcance en free tier no confirmado | Sí | No cuantificado | Distingue personal (gratis) vs. comercial (pago) — favorable para hobby, pero límites poco claros |

**Recomendación inicial de B:** Skinport (`/v1/items` + `/v1/sales/history`) como fuente primaria gratuita, csgotrader.app como complementaria aceptando su fragilidad, evitar CSFloat para precios, evitar Pricempire/SteamAnalyst pagos por ahora.

---

## 3. Debate — abogado del diablo vs. investigadores

El tercer agente atacó la convergencia de A y B ("construir histórico propio con snapshots + Skinport/priceoverview") en 5 frentes. Resumen de cada punto y cómo respondió cada investigador:

### 3.1 Riesgo legal si el proyecto crece
**Crítica:** ausencia de jurisprudencia sobre bans por leer precios no es evidencia de seguridad — Valip prioriza casos con impacto económico. Si el proyecto se hace público (tráfico de Reddit, etc.), el patrón agregado de requests puede parecer un bot de mercado, y ahí el riesgo deja de ser solo del autor.
**Réplica de A:** aceptada parcialmente. Ajuste de diseño: si hay tráfico de terceros, `priceoverview` debe quedar **detrás de la caché/BD propia** — ningún visitante debe generar una request directa a Steam. Esto ya estaba implícito en "histórico propio", ahora es explícito como requisito, no optimización.

### 3.2 Riesgo operacional: IP/cuenta de Steam personal en juego
**Crítica:** si el cron corre en la IP doméstica donde el usuario también juega/tradea, un 429 no distingue "bot de precios" de "sesión de juego" — riesgo de fricción en Market Trading Restrictions de la cuenta real, no solo un rate-limit molesto.
**Réplica de A (punto más importante de todo el debate):** aceptada y ajustada la recomendación de infraestructura. La mitigación **no requiere pagar un VPS** — un contenedor gratuito (Oracle Cloud Free Tier, Fly.io free, Raspberry Pi en otra red) rompe la correlación IP sin romper el presupuesto ~0. **"Mantener el cron en la IP donde juegas es el error, no el presupuesto."**

### 3.3 Fragilidad de mantenimiento — ranking
**Crítica inicial:** Skinport (API versionada) < SCM `priceoverview` (estable pero informal) < csgotrader.app (endpoint interno de extensión, puede desaparecer en un commit). El fallback de scraping HTML de SCM es el más frágil de todos.
**Réplica de B (ajusta el ranking):** Skinport claramente más estable; pero SCM debería acercarse más a csgotrader de lo que sugiere una posición intermedia, porque `priceoverview` en la práctica tiene bloqueos de IP y rate limits agresivos sin documentación formal. Ranking ajustado: **Skinport > SCM ≈ csgotrader** (ambos "contratos informales con internet", csgotrader con el riesgo adicional de desaparecer en un commit).

### 3.4 Términos no verificados de Skinport/CSFloat
**Crítica:** B no confirmó el ToS de Skinport sobre republicar datos de terceros — lanzar sin verificarlo es apostar a que "probablemente esté bien".
**Réplica de B:** intentó cerrarlo y **no pudo** — el ToS de Skinport está detrás de una SPA que no expone el texto a fetch simple, y la doc de API solo advierte no compartir la key, sin lenguaje sobre reuso/atribución/terminación. **Conclusión honesta: este punto queda sin resolver, no es FUD del abogado del diablo — es un hueco real de diligencia.** Antes de comprometerse a Skinport hay que crear cuenta y leer el ToS logueado, o escribir a soporte.

### 3.5 Punto ciego compartido: continuidad del cron
**Crítica:** ambos investigadores asumen un cron confiable desde el día 1; si el proyecto tiene downtime o se abandona semanas, el histórico tendrá huecos permanentes.
**Réplica de A:** aceptado sin objeción — huecos de cron son aceptables para un hobby, se documentan como limitación conocida, no se resuelven con infraestructura cara.
**Réplica de B:** aceptado, con un matiz — las ventanas agregadas de Skinport (24h/7d/30d/90d) permiten recuperar *parte* de un hueco reciente; SCM y csgotrader no ofrecen ese colchón, ahí el hueco sí es permanente.

---

## 4. Trade-offs consolidados

| Opción | Costo | Riesgo legal/ToS | Riesgo de fragilidad | Da histórico nativo | Veredicto |
|---|---|---|---|---|---|
| SCM `priceoverview` | Gratis | Bajo para uso pasivo de un usuario; sube si el proyecto gana tráfico público | Medio-alto (endpoint no oficial, rate limits agresivos no documentados) | No | **Usar**, detrás de caché propia, desde IP separada de la cuenta de juego |
| SCM `pricehistory` / scraping HTML | Gratis | Alto (requiere login persistente o depende de estructura de página) | Muy alto | Sí, pero fresa como base | **No usar** |
| Skinport | Gratis | **Sin verificar** (bloqueo real) | Bajo-medio (API versionada, límites documentados) | Solo agregados por ventana | **Usar como cruce**, condicionado a verificar ToS antes de comprometerse |
| csgotrader.app | Gratis | Bajo (no hay ToS formal, pero tampoco garantía) | Alto (endpoint interno no oficial) | No (solo snapshot) | Complementario opcional, nunca base |
| CSFloat | Gratis | No aplica a precios (no da histórico) | — | No | No usar para precios |
| Pricempire / SteamAnalyst | $99.90–199.90/mes o límites de free tier poco claros | Formal pero de pago | Bajo | Sí (solo plan pago) | Descartado — fuera de presupuesto ~0 |

## 5. Riesgos abiertos / a verificar antes de implementar

1. **Bloqueante:** leer el ToS real de Skinport (crear cuenta y revisar logueado, o escribir a soporte) sobre reuso de datos por terceros y atribución antes de comprometerse a esa API.
2. **Diseño no negociable:** el scheduler/cron de recolección debe correr desde una IP y/o cuenta de Steam distinta a la personal del usuario (contenedor gratuito, no necesita ser de pago).
3. **Diseño requerido:** si el proyecto expone datos a otros usuarios (no solo al autor), ninguna visita debe generar una request directa a Steam — todo pasa por caché/BD propia.
4. El esquema de datos del histórico debe tolerar huecos explícitos (no interpolar silenciosamente) — no prometer "histórico completo" como feature hasta tener meses de uptime demostrado.

## 6. Catálogo de nombres de skins (post-v1, para reemplazar la watchlist escrita a mano)

Tras ver v1 funcionando, surgió la necesidad de no depender de una lista de `market_hash_name` escrita a mano — se investigaron dos opciones para obtener un catálogo/listado de qué skins existen en CS2 (no reemplaza la fuente de precio, que sigue siendo `priceoverview`):

- **`ByMykel/CSGO-API`** (github.com/ByMykel/CSGO-API, MIT): dataset estático de JSON (`skins_not_grouped.json`, 21,407 entradas), gratis, sin API key, sin rate limit (son archivos servidos como JSON estático). Cada entrada trae un campo `market_hash_name` literal, verificado carácter por carácter compatible con lo que espera `priceoverview` (incluye casos especiales como StatTrak™ y ★). Solo da catálogo (nombre, arma, rareza, colección), no precio. También expone `stickers.json`, `keychains.json`, `agents.json`, `music_kits.json`, etc.
- **`market/search/render` de Steam** (`https://steamcommunity.com/market/search/render/?query=<texto>&appid=730&norender=1&count=<n>&start=<n>`): endpoint no oficial pero público, sin login, devuelve catálogo Y precio en la misma respuesta (`hash_name`, `sell_price_text`). Más agresivo con rate-limiting que `priceoverview` — no confirmado para uso en bucles grandes; recomendable cachear ≥10 min y usarlo puntual (búsqueda por texto), no para listar el catálogo completo repetidamente.

**Recomendación:** usar `ByMykel/CSGO-API` como catálogo base (gratis, estable, sin rate limit) y seguir usando `priceoverview` para el precio en vivo de cada item, tal como ya funciona en v1. `market/search/render` queda como fallback puntual para validar/buscar un nombre que el dataset estático aún no tenga (drops muy recientes).
