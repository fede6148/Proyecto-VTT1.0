# FASE I.4.11 — Toolbar superior de iniciativa real

## Correcciones

### 1. Toolbar.jsx

El archivo real `src/components/table/topbar/Toolbar.jsx` todavía renderizaba el botón viejo:

```jsx
<button title="Tracker de iniciativa">⚔</button>
```

Ahora se reemplaza por:

```jsx
<InitiativeTool campaignId={campaignId} isGM={isGM} />
```

### 2. InitiativeTool.jsx

Se implementa el comportamiento pedido:

Cerrado:

```txt
- Turno actual
- Siguiente
- Ver lista
- Finalizar
```

Abierto:

```txt
- Lista de participantes
- Ronda
- Turno actual
- Tirar faltantes
- Siguiente
- Minimizar
- Finalizar
```

También corrige el import de CSS:

```js
import styles from '../Toolbar.module.css';
```

### 3. emitters.js

El frontend estaba emitiendo eventos snake_case:

```txt
initiative:start_from_encounters
initiative:add_encounter_wave
initiative:roll_missing
```

pero el backend actual escucha camelCase:

```txt
initiative:startFromEncounters
initiative:addEncounterWave
initiative:rollAll
```

Se alinean los eventos al backend actual.

Además, `emitInitiativeStartFromEncounters` y `emitInitiativeAddEncounterWave` ahora aceptan estas dos firmas:

```js
emitInitiativeStartFromEncounters(campaignId, encounterIds, options, callback)
emitInitiativeStartFromEncounters(campaignId, { encounterIds, mode }, callback)
```

### 4. initiative.store.js

El backend manda `rollMode` y `waveCount`; el store ahora los conserva y también mantiene compatibilidad con `mode` y `wave`.

## Archivos

```txt
src/components/table/topbar/Toolbar.jsx
src/components/table/topbar/InitiativeTool.jsx
src/socket/emitters.js
src/store/initiative.store.js
```
