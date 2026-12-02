# FASE I.6.7 — Saltar turno manual

## Objetivo

Agregar un botón para que el GM pueda saltar el turno actual sin quitar al combatiente de la iniciativa.

## Archivos reemplazados

```txt
vtt-backend/src/services/initiative.service.js
vtt-backend/src/sockets/initiative.socket.js
vtt-frontend/src/socket/emitters.js
vtt-frontend/src/components/table/topbar/InitiativeTool.jsx
vtt-frontend/src/components/table/Toolbar.module.css
```

## Backend

Se agrega:

```js
skipTurn({ userId, campaignId })
```

Por ahora delega en `nextTurn()`, porque el flujo ya hace lo correcto:

```txt
- Sólo GM.
- Marca hasActed.
- Avanza al siguiente vivo.
- Salta HP 0.
- Si envuelve, sube ronda.
- Resetea hasActed en ronda nueva.
```

## Socket

Se agrega evento:

```txt
initiative:skip
```

Devuelve y emite:

```txt
initiative:state
initiative:turn
```

## Frontend

Se agrega:

```js
emitInitiativeSkip(campaignId)
```

Y un botón:

```txt
⏭ Saltar
```

junto a `Siguiente` y `Finalizar`.

También aparece en el footer del popover.

## Prueba esperada

```txt
1. Iniciar combate.
2. Abrir lista de iniciativa.
3. Pulsar Saltar.
4. El turno actual se marca como actuado.
5. Avanza al siguiente vivo.
6. No se quita ningún combatiente.
7. HP 0 sigue siendo saltado.
