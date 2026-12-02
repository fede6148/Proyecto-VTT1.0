# FASE G.11 — Cantidad al agregar criaturas a Encounter

## Archivo reemplazado

```txt
src/components/table/gm-panel/tools/EncounterManager.jsx
```

## Qué agrega

Sobre G.10, cada card de Encounter ahora permite:

```txt
Agregar criatura... | Cantidad | ➕×N
```

Ejemplo:

```txt
Goblin | 4 | ➕×4
```

Crea 4 tokens NPC asociados al encounter.

## Reglas respetadas

- Los encuentros se siguen creando solo desde `GM Panel → Tokens → Encuentros`.
- No se crean criaturas nuevas desde EncounterManager.
- Solo se spawnean criaturas existentes del Compendium.
- Cada token nace con:
  - `encounterId`
  - `visibilityGroup`
  - `isVisible` según `encounter.visible`

## Detalle

Los tokens se colocan alrededor del centro del mapa con una pequeña formación para evitar que nazcan todos en la misma celda.

## Validación

1. Crear criatura `Goblin` en Compendium.
2. Crear Encounter `Patrulla`.
3. En la card de `Patrulla`, elegir `Goblin`.
4. Poner cantidad `4`.
5. Click en `➕×4`.
6. Confirmar que se crean 4 tokens en el mapa.
7. Confirmar que todos pertenecen al encounter.
8. Ocultar/Activar el encounter y validar visibilidad.
