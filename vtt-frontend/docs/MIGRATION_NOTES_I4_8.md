# FASE I.4.8 — Quitar LeftGmPanel legacy de TablePage

## Error corregido

```txt
Failed to resolve import "@/components/table/left-panel/LeftGmPanel" from "src/pages/TablePage.jsx"
```

## Causa

`LeftGmPanel` pertenece al panel viejo. La estructura actual usa:

```txt
src/components/table/gm-panel/GMPanelToolbar.jsx
```

Por eso `TablePage.jsx` no debe importar ni renderizar:

```txt
src/components/table/left-panel/LeftGmPanel
```

## Cambio aplicado

En `src/pages/TablePage.jsx`:

```txt
- Se elimina import de LeftGmPanel.
- Se elimina render de LeftGmPanel si existía.
- Se mantienen imports correctos:
  Toolbar    → '@/components/table/topbar/Toolbar'
  RightPanel → '@/components/table/panels/RightPanel'
  GMPanelToolbar → '@/components/table/gm-panel/GMPanelToolbar'
```

## Verificación recomendada

```bash
grep -R "@/components/table/left-panel" src
grep -R "LeftGmPanel" src
grep -R "@/components/table/RightPanel" src
grep -R "@/components/table/InitiativeTracker" src
grep -R "@/components/table/Toolbar" src
```

Resultado esperado:

```txt
sin imports activos viejos
```

Si queda algo dentro de `legacy/`, no debería importarse desde código activo.
