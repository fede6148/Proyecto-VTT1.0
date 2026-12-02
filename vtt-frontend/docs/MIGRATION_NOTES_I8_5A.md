# FASE I.8.5A — Selección múltiple + iniciativa

## Objetivo

Agregar acciones de iniciativa al menú `MAS...` de la barra de selección múltiple.

## Archivos reemplazados

```txt
vtt-frontend/src/components/table/panels/TokenSelectionActionBar.jsx
vtt-frontend/src/store/initiative.store.js
vtt-frontend/src/store/map.store.js
vtt-frontend/src/socket/emitters.js
vtt-backend/src/services/initiative.service.js
vtt-backend/src/sockets/initiative.socket.js
```

## Nuevas acciones en MAS...

Sólo para GM y sólo si hay una iniciativa activa:

```txt
Agregar a iniciativa
Quitar de iniciativa
```

## Reglas

```txt
Agregar a iniciativa:
- Sólo muestra la opción si hay tokens seleccionados que todavía no están en iniciativa.
- Envía cada token seleccionado usando initiative:add.
- El backend busca el token real en DB y crea una entrada en initPoolPlayers o initPoolNPC según isPlayerToken.

Quitar de iniciativa:
- Sólo muestra la opción si hay tokens seleccionados que ya están en iniciativa.
- Usa initiative:remove con el tokenId/combatantId.
```

## Backend

Se agrega en `initiative.service.js`:

```js
addTokenToInitiative({ userId, campaignId, tokenId })
```

Hace:

```txt
- valida GM
- busca combate activo
- busca token por campaignId + tokenId
- evita duplicados
- agrega a initPoolPlayers o initPoolNPC
- reconstruye turnOrder preservando el turno actual cuando sea posible
- guarda y emite initiative:state desde socket
```

## No incluido

```txt
✖ Duplicar seleccionados
✖ Aplicar condiciones grupales
✖ Roll automático al agregar token
```

## Prueba esperada

```txt
1. Iniciar una iniciativa desde encuentros.
2. Seleccionar 2+ tokens que no estén en iniciativa.
3. MAS... → Agregar a iniciativa.
4. Los tokens deberían aparecer en la lista de iniciativa.
5. Seleccionar tokens que ya estén en iniciativa.
6. MAS... → Quitar de iniciativa.
7. Deberían desaparecer de la lista de iniciativa sin borrar tokens del mapa.
```
