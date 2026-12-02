# FASE I.4.9 — TablePage imports según árbol real

## Estructura usada

```txt
src/components/table/
 ┣ gm-panel/GMPanelToolbar.jsx
 ┣ panels/RightPanel.jsx
 ┣ panels/InitiativeTracker.jsx
 ┣ topbar/Toolbar.jsx
 ┣ topbar/InitiativeTool.jsx
 ┗ Toolbar.module.css
```

## Imports corregidos en TablePage.jsx

```js
import { Toolbar } from '@/components/table/topbar/Toolbar';
import { RightPanel } from '@/components/table/panels/RightPanel';
import { GMPanelToolbar } from '@/components/table/gm-panel/GMPanelToolbar';
```

## Eliminado de TablePage.jsx

```txt
- import de LeftGmPanel
- import de InitiativeTracker
- render de InitiativeTracker como overlay
- render de LeftGmPanel legacy
```

## Regla final

```txt
TablePage renderiza estructura general.
Topbar maneja iniciativa con InitiativeTool.
GMPanelToolbar maneja herramientas GM.
RightPanel maneja chat/dados/notas.
```

## Verificación

```bash
grep -R "@/components/table/RightPanel" src
grep -R "@/components/table/InitiativeTracker" src
grep -R "@/components/table/TokenPanel" src
grep -R "@/components/table/Toolbar" src
grep -R "@/components/table/left-panel" src
grep -R "LeftGmPanel" src/pages src/components/table/gm-panel src/components/table/topbar src/components/table/panels
```
