# FASE G.11.1 — Spawn alrededor del centro visible de cámara

## Archivo reemplazado

```txt
src/components/table/gm-panel/tools/EncounterManager.jsx
```

## Cambio

Antes:

```txt
Al agregar criaturas a un Encounter, los tokens nacían alrededor del centro absoluto del mapa.
```

Ahora:

```txt
Al agregar criaturas a un Encounter, los tokens nacen alrededor del centro visible de la cámara del mapa.
```

## Ventaja

El GM puede mover la cámara a una zona específica del mapa y poblar ese sector con NPCs desde:

```txt
GM Panel → Tokens → Encuentros → Agregar criatura ×N
```

## Fallback

Si por algún motivo no se puede leer el canvas/cámara, se conserva el comportamiento anterior:

```txt
fallback → centro del mapa
```

## Detalle técnico

Se usa:

```txt
useCameraStore.getCamera(campaignId, activeMapId)
canvas.width / canvas.height
getMapLayout(activeMap, IMAGE_CACHE[activeMap.imageUrl])
```

para convertir:

```txt
centro de pantalla → coordenada mundo → celda de grilla
```

Luego se aplica una pequeña formación alrededor de esa celda.
