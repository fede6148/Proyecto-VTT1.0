# FASE I.4.7 — Quitar InitiativeTracker de TablePage

## Error corregido

```txt
Failed to resolve import "@/components/table/InitiativeTracker" from "src/pages/TablePage.jsx"
```

## Causa

`TablePage.jsx` todavía importaba:

```js
import { InitiativeTracker } from '@/components/table/InitiativeTracker';
```

pero esa ruta ya no corresponde y, además, la iniciativa ya no debe renderizarse desde `TablePage` como overlay.

## Cambio aplicado

En `src/pages/TablePage.jsx`:

```txt
- Se elimina el import de InitiativeTracker.
- Se elimina el render condicional de InitiativeTracker / initiativeOverlay.
- Se mantienen imports correctos:
  Toolbar    → '@/components/table/topbar/Toolbar'
  RightPanel → '@/components/table/panels/RightPanel'
```

## Arquitectura final

```txt
TablePage
 ├─ renderiza Toolbar
 ├─ renderiza RightPanel
 └─ NO renderiza InitiativeTracker

Toolbar / InitiativeTool
 └─ maneja la iniciativa como dropdown integrado
```

## Verificación

Ejecutar:

```bash
grep -R "@/components/table/RightPanel" src
grep -R "@/components/table/InitiativeTracker" src
grep -R "@/components/table/TokenPanel" src
grep -R "@/components/table/Toolbar" src
grep -R "components/table/toolbar" src
```

Resultado esperado:

```txt
sin imports activos viejos
```

Puede quedar solamente algún comentario dentro de legacy, pero no debería romper Vite.
