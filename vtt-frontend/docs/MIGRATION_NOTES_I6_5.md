# FASE I.6.5 — UI de botones en Iniciativa por encuentros

## Objetivo

Hacer visibles y coherentes los botones de la sección:

```txt
Tokens → Encuentros → Iniciativa por encuentros
```

## Problema

La sección usaba estilos inline y botones HTML sin clases específicas.

Eso hacía que:

```txt
- Todos
- Limpiar
- Iniciar iniciativa
- Agregar oleada
```

se vieran apagados o casi invisibles cuando estaban deshabilitados, y sin estilo consistente con el resto del panel.

## Archivos reemplazados

```txt
vtt-frontend/src/components/table/gm-panel/tools/EncounterManager.jsx
vtt-frontend/src/components/table/gm-panel/GMPanelToolbar.module.css
```

## Cambios

### EncounterManager.jsx

Se reemplazó la sección inline por clases CSS:

```txt
initiativeEncounterBox
initiativeEncounterHeader
initiativeEncounterHint
initiativeEncounterSection
initiativeEncounterLabel
initiativeEncounterGrid
initiativeGhostBtn
initiativePrimaryBtn
initiativeAccentBtn
initiativeEncounterSelect
initiativeEncounterSummary
```

### GMPanelToolbar.module.css

Se agregaron estilos específicos:

```txt
- Botón secundario: Todos / Limpiar
- Botón primario púrpura: Iniciar iniciativa
- Botón acento dorado: Agregar oleada
- Disabled legible, no invisible
- Select compacto con focus
- Header con badge de conteo
- Summary con mejor contraste
```

## No se tocó

```txt
- lógica de iniciativa
- stores
- sockets
- backend
- variables.css
- vtt-popover.css
```

## Prueba esperada

```txt
1. Abrir Tokens → Encuentros.
2. Ver Iniciativa por encuentros.
3. Los botones deben ser visibles aun cuando estén disabled.
4. Al seleccionar encuentros con tokens, Iniciar iniciativa y Agregar oleada deben verse activos y con estilo.
