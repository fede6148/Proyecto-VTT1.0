# FASE I.6.2 — hasActed real por ronda

## Objetivo

Marcar qué combatientes ya actuaron en la ronda actual.

## Archivos reemplazados

```txt
vtt-backend/src/services/initiative.service.js
vtt-frontend/src/components/table/topbar/InitiativeTool.jsx
```

## Backend

`initiative:next` ya llama a:

```js
initiativeService.nextTurn()
```

y luego emite `initiative:state`, por eso no fue necesario modificar `initiative.socket.js`.

## Cambios en nextTurn()

Al pulsar `Siguiente`:

```txt
1. Lee currentIdx actual.
2. Marca al combatiente actual como hasActed: true.
3. Busca el siguiente combatiente vivo.
4. Si no se envuelve la ronda:
   - Guarda currentIdx nuevo.
   - Persiste initPoolPlayers/initPoolNPC con hasActed actualizado.
5. Si se envuelve a nueva ronda:
   - Suma round + 1.
   - Resetea hasActed: false para todos.
   - Guarda currentIdx nuevo.
```

## Frontend

`InitiativeTool.jsx` muestra un badge:

```txt
Actuó
```

en los combatientes que ya actuaron y no son el turno actual.

## No se tocó

```txt
- initiative.socket.js
- initiative.store.js
- turnOrder
- HP sync
- skip HP 0
```

## Prueba esperada

```txt
1. Iniciar combate.
2. Pulsar Siguiente.
3. El combatiente anterior debe mostrar "Actuó".
4. Repetir hasta terminar la ronda.
5. Al volver al primer combatiente, round debe subir y los "Actuó" deben resetearse.
```
