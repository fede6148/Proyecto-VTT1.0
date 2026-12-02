# FASE I.5 — InitiativeCombat persistente + InitPoolPlayers / InitPoolNPC

## Objetivo

Se reemplaza la iniciativa en memoria por un modelo persistente MongoDB:

```txt
src/models/InitiativeCombat.js
```

El combate activo guarda:

```txt
initPoolPlayers[]
initPoolNPC[]
turnOrder[]
round
currentIdx
active
encounterIds
encounterGroups
```

## Backend agregado/reemplazado

```txt
vtt-backend/src/models/InitiativeCombat.js
vtt-backend/src/services/initiative.service.js
vtt-backend/src/sockets/initiative.socket.js
vtt-backend/src/sockets/token.socket.js
```

## Frontend reemplazado

```txt
vtt-frontend/src/components/table/topbar/InitiativeTool.jsx
vtt-frontend/src/components/table/topbar/Toolbar.jsx
vtt-frontend/src/components/table/Toolbar.module.css
vtt-frontend/src/store/initiative.store.js
vtt-frontend/src/socket/emitters.js
```

## Comportamiento implementado

### Pools persistentes

```txt
InitPoolPlayers → InitiativeCombat.initPoolPlayers[]
InitPoolNPC     → InitiativeCombat.initPoolNPC[]
```

### Al iniciar encuentro

```txt
1. Se desactivan combates previos de la campaña.
2. Se crea un InitiativeCombat activo.
3. Se cargan NPC de los encounters seleccionados.
4. Se cargan players del/los mapas involucrados.
5. Se crea turnOrder ordenado por iniciativa.
6. Se emite initiative:state por socket.
```

### Tiradas

```txt
Players:
- Pueden tirar su propia iniciativa.
- El resultado se guarda en initPoolPlayers.
- El turnOrder se reordena.

NPC:
- GM puede tirar faltantes.
- El resultado se guarda en initPoolNPC.
- El turnOrder se reordena.
```

### Oleadas

```txt
- GM puede agregar otro encounter como oleada.
- Se agregan nuevos NPC a initPoolNPC.
- Se reordena el turnOrder.
```

### HP 0

```txt
- Si hp.max > 0 y hp.current <= 0, el combatiente queda marcado como skipped.
- initiative:next saltea combatientes con HP 0.
- Si HP vuelve a ser mayor a 0, se reintegra en su lugar normal del turnOrder.
```

`token.socket.js` ahora sincroniza cambios de HP con el InitiativeCombat activo.

## UI

El toolbar queda:

### Cerrado

```txt
- Turno actual con nombre
- Siguiente
- Finalizar
```

El botón del turno actual abre/cierra el popover.

### Abierto

```txt
- Ronda
- Botón Tirar faltantes
- Lista de participantes
- Turno actual resaltado
- Turnos en espera tenues
- Muertos / HP 0 diferenciados
- Barra de vida sólo visible para GM
- Input number para editar iniciativa
```

## Nota

No se agrega ruta REST porque la iniciativa opera por socket y sincroniza con `initiative:sync`.
