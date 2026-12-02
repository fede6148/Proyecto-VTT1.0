# FASE I.7.1 — Botón “Centrar turno” vía ui.store

## Objetivo

Agregar un botón manual para centrar la cámara en el token del turno actual, usando Zustand (`ui.store`) como canal interno.

## Archivos reemplazados

```txt
vtt-frontend/src/store/ui.store.js
vtt-frontend/src/canvas/GameCanvas.jsx
vtt-frontend/src/components/table/topbar/InitiativeTool.jsx
vtt-frontend/src/components/table/Toolbar.module.css
```

## Cambios

### ui.store.js

Se agrega:

```js
centerCurrentTurnRequestId: 0
requestCenterCurrentTurn()
```

Cada click incrementa `centerCurrentTurnRequestId`.

### InitiativeTool.jsx

Se agrega botón:

```txt
🎯 Centrar
```

en el toolbar activo de iniciativa.

También se agrega `Centrar turno` en el footer del popover.

### GameCanvas.jsx

Observa:

```js
centerCurrentTurnRequestId
```

y ejecuta:

```js
centerCurrentTurnTokenManually()
```

Esto busca el combatiente actual de `initiative.store`, encuentra su token en `map.store` y usa el centrado suave ya existente.

## Reglas de centrado

Se reutilizan las reglas actuales:

```txt
GM:
- Puede centrar cualquier token activo.

PLAYER:
- Sólo centra si el token activo le pertenece.
- Sólo centra si tiene más de un token propio en el mapa.
```

## No se tocó

```txt
- backend
- sockets
- initiative.store
- map.store
- renderer
- token highlight
```

## Nota sobre icons.zip

No se integró `icons.zip` en esta fase para evitar introducir rutas/assets nuevos en medio del cierre de iniciativa. Se usó `🎯` como icono temporal. El zip puede revisarse en una fase posterior de iconografía/UI final.

## Prueba esperada

```txt
1. Iniciar combate.
2. Mover la cámara lejos del token actual.
3. Pulsar 🎯 Centrar.
4. La cámara vuelve suavemente al token activo.
5. Siguiente/Saltar siguen funcionando.
6. El auto-center de cambio de turno sigue igual.
```
