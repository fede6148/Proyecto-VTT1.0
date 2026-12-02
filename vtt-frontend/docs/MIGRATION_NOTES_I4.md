# FASE I.4 — UX de iniciativa

## Archivos reemplazados

```txt
src/components/table/gm-panel/tools/EncounterManager.jsx
src/components/table/panels/InitiativeTracker.jsx
src/store/initiative.store.js
```

## Cambios

### EncounterManager

Se reorganizó el recuadro `Iniciativa por encuentros`:

```txt
Selección
 ├─ Todos
 └─ Limpiar

Modo
 └─ Manual / Automática

Acciones
 ├─ Iniciar iniciativa
 └─ Agregar oleada

Resumen
 └─ Seleccionados: X grupos · Y tokens
```

### InitiativeTracker

Se adopta la opción 2:

```txt
- Vista integrada al panel/toolbar.
- Vista completa con lista de participantes.
- Vista compacta/minimizada.
- En modo compacto muestra turno actual + botón siguiente.
- Botón para volver a abrir la lista.
- Botón para tirar iniciativas faltantes.
- Botón individual 🎲 para tirar iniciativa de un combatiente.
```

## Criterio elegido

Se eligió integrar la iniciativa al toolbar/panel porque mantiene la UI consistente con el resto del VTT y evita ventanas flotantes sobre el mapa.
