# FASE I.3 — Controles visuales de iniciativa desde EncounterManager

## Archivos reemplazados

```txt
src/components/table/gm-panel/tools/EncounterManager.jsx
src/socket/emitters.js
src/store/ui.store.js
```

## Qué agrega

```txt
- Selección por checkbox de uno o varios encuentros.
- Caja superior "Iniciativa por encuentros".
- Botón Todos.
- Botón Limpiar.
- Modo Manual / Automática.
- Botón Iniciar.
- Botón Agregar oleada.
- Contador de grupos y tokens seleccionados.
```

## Regla de diseño

La iniciativa se arma desde grupos de encuentro, no desde un único encounter.

```txt
Encuentro A + Encuentro B → Iniciar iniciativa
Encuentro C → Agregar oleada al combate activo
```

## Nota

Este paquete espera que ya esté aplicado el backend de I.1/I.2, que agrega los eventos:

```txt
initiative:start_from_encounters
initiative:add_encounter_wave
initiative:roll_missing
```
