# FASE G.10 — Agregar criatura del Compendium a un Encounter

## Archivo reemplazado

```txt
src/components/table/gm-panel/tools/EncounterManager.jsx
```

## Qué agrega

Dentro de:

```txt
GM Panel → Tokens → Encuentros
```

cada card de Encounter ahora tiene:

```txt
<select> Agregar criatura...
<button> ➕
```

Eso permite crear un token NPC desde una plantilla del Compendium directamente dentro de ese Encounter.

## Regla respetada

Los encuentros se siguen creando únicamente desde:

```txt
GM Panel → Tokens → Encuentros
```

Esta fase no crea encuentros desde otros lugares. Solo asigna criaturas existentes a encuentros existentes.

## Comportamiento

Al agregar una criatura:

```txt
CreatureTemplate
  ↓ spawn
Token NPC
  ↓
encounterId = encounter._id
visibilityGroup = encounter.name
isVisible = encounter.visible
```

El backend ya acepta `encounterId` en `token:create`, `token:update` y `/compendium/:creatureId/spawn`.

## Spawn

El token nace cerca del centro del mapa activo, con una pequeña formación alrededor del centro para evitar apilamiento directo.

## Validación

1. Crear una criatura en Compendium.
2. Crear un Encounter desde Tokens → Encuentros.
3. En la card del Encounter, elegir la criatura.
4. Click en ➕.
5. Confirmar que aparece un token en el mapa.
6. Ocultar/Activar el Encounter y verificar que el token responde.
7. Editar el token y confirmar que tiene asignado ese Encounter.
