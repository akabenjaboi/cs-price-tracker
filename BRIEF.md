# Brief inicial — CS Price Tracker

(Material de partida para el brainstorm con Superpowers. Borrar cuando exista el diseño aprobado.)

## Idea
Página web para trackear precios de skins/armas de Counter-Strike 2.

## Lo que sé que quiero
- Ver precio actual y evolución histórica de skins que me interesan.
- Interfaz web (una página, no una app compleja, al menos al inicio).

## Preguntas abiertas (para el brainstorm)
- Fuente de datos: ¿Steam Community Market (endpoints no oficiales, rate limits duros),
  APIs de terceros (Skinport, CSFloat, agregadores tipo csgotrader), o ambas?
  ¿Términos de servicio de cada una?
- ¿Snapshot bajo demanda o recolección periódica con historial propio (necesita BD y scheduler)?
- ¿Solo lectura o alertas de precio?
- Stack: sin decidir — que la recomendación salga del diseño, no al revés.
- Alcance v1: ¿qué es lo MÍNIMO útil?

## Restricciones
- Presupuesto de infraestructura: ~0 (hobby). Preferir gratis/self-hosted.
- Respetar rate limits y ToS de las fuentes.
