# FASE I.4.1 — Separar responsabilidades: Encuentros vs Iniciativa

## Problema corregido

El paquete anterior mezclaba responsabilidades:

```txt
Encuentros estaba intentando manejar demasiado del turno actual.
```

Además, en algunas bases desaparecía el bloque de opciones porque el paquete incremental tomó un archivo sin los controles I.3.

## Criterio nuevo

```txt
Encuentros:
- administra grupos NPC
- selecciona uno o varios encuentros
- inicia iniciativa
- agrega oleadas

Botón Iniciativa / InitiativeTracker:
- muestra turno actual
- pasa turno
- despliega lista de combatientes
- edita iniciativa
- tira iniciativas faltantes
- finaliza combate
```

## Archivos reemplazados

```txt
src/components/table/gm-panel/tools/EncounterManager.jsx
src/components/table/panels/InitiativeTracker.jsx
src/socket/emitters.js
src/store/initiative.store.js
```

## Resultado esperado

En Encuentros vuelve a verse:

```txt
Iniciativa por encuentros
 ├─ Selección
 │   ├─ Todos
 │   └─ Limpiar
 ├─ Modo
 │   └─ Manual / Automática
 ├─ Acciones
 │   ├─ Iniciar iniciativa
 │   └─ Agregar oleada
 └─ Seleccionados: X grupos · Y tokens
```

En Iniciativa:

```txt
Cerrado:
- Turno actual
- Siguiente
- Ver lista
- Finalizar

Abierto:
- Lista de participantes
- Ronda
- Turno actual
- Tirar faltantes
- Siguiente
- Minimizar
- Finalizar
```
