# FASE I.6.6 — Quitar combatiente de iniciativa

## Objetivo

Permitir al GM quitar un combatiente de la iniciativa sin borrar el token del mapa.

## Archivos reemplazados

```txt
vtt-backend/src/services/initiative.service.js
vtt-backend/src/sockets/initiative.socket.js
vtt-frontend/src/socket/emitters.js
vtt-frontend/src/components/table/topbar/InitiativeTool.jsx
```

## Backend

Se agrega:

```js
removeCombatant({ userId, campaignId, combatantId })
```

Comportamiento:

```txt
- Sólo GM.
- Busca el combatiente en initPoolPlayers/initPoolNPC.
- Lo remueve de los pools.
- Recalcula turnOrder.
- Ajusta currentIdx.
- Si no queda ningún combatiente, finaliza el combate activo.
```

## Socket

Se agrega handler:

```txt
initiative:remove
```

que emite:

```txt
initiative:state
initiative:turn
```

si corresponde.

## Frontend

`emitters.js` ya tenía `emitInitiativeRemove`, se conserva.

`InitiativeTool.jsx` agrega botón `⊖` en la columna de acción de cada combatiente con iniciativa definida.

## No toca

```txt
- token del mapa
- HP
- dados
- orden de iniciativa salvo por remover al participante
```

## Prueba esperada

```txt
1. Iniciar combate.
2. Abrir lista de iniciativa.
3. Pulsar ⊖ sobre un combatiente.
4. Confirmar.
5. El combatiente desaparece de la lista.
6. El token sigue en el mapa.
7. Siguiente turno sigue funcionando.
