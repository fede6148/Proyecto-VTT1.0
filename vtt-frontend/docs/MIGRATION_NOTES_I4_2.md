# FASE I.4.2 — Iniciativa real en toolbar superior

## Problema corregido

El botón ⚔ del toolbar superior todavía hacía esto:

```txt
click → initiativeOpen → TablePage renderiza InitiativeTracker como overlay/ventana
```

Por eso no se cumplía el flujo pedido.

## Nuevo comportamiento

El toolbar superior ahora usa:

```txt
src/components/table/toolbar/InitiativeTool.jsx
```

## Resultado

### Cerrado

```txt
- Muestra el turno actual en el botón ⚔
- Muestra botón → para pasar turno
```

### Abierto

```txt
- Dropdown bajo el toolbar
- Lista de participantes del combate
- Ronda actual
- Turno actual
- Tirar faltantes
- Siguiente
- Finalizar
```

## Separación de responsabilidades

```txt
Tokens → Encuentros:
- crea y administra grupos NPC
- selecciona encounters
- inicia iniciativa
- agrega oleadas

Toolbar superior → Iniciativa:
- maneja turnos
- muestra turno actual
- despliega lista de participantes
```

## Archivos reemplazados / agregados

```txt
src/components/table/toolbar/InitiativeTool.jsx
src/components/table/toolbar/Toolbar.jsx
src/pages/TablePage.jsx
src/socket/emitters.js
src/store/initiative.store.js
```

## Importante

`TablePage.jsx` ya no renderiza:

```txt
<div className={styles.initiativeOverlay}>
  <InitiativeTracker />
</div>
```

La iniciativa ahora vive dentro del toolbar superior.
