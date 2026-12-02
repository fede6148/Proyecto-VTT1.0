# FASE F.8.4 — Separación Popover / Tool

## Objetivo

Aplicar la regla:

```txt
Popover = contenedor visual desplegable
Tool    = herramienta funcional reusable
```

## Archivos incluidos

```txt
src/components/table/gm-panel/tools/SceneTool.jsx
src/components/table/gm-panel/tools/TokensTool.jsx
src/components/table/gm-panel/tools/FogTool.jsx
src/components/table/gm-panel/tools/RulerTool.jsx
src/components/table/gm-panel/tools/AppearanceTool.jsx
src/components/table/gm-panel/tools/PlayersTool.jsx
src/components/table/gm-panel/tools/index.js

src/components/table/gm-panel/popovers/ScenePopover.jsx
src/components/table/gm-panel/popovers/TokensPopover.jsx
src/components/table/gm-panel/popovers/FogPopover.jsx
src/components/table/gm-panel/popovers/RulerPopover.jsx
src/components/table/gm-panel/popovers/AppearancePopover.jsx
src/components/table/gm-panel/popovers/PlayersPopover.jsx

src/components/table/gm-panel/GMPanelToolbar.module.css
```

También se incluye `gm-panel/tools/maps/` para que `SceneTool` siga importando `MapsTool` desde la nueva arquitectura.

## Qué queda como legacy temporal

No borrar todavía:

```txt
src/components/table/toolbar/AppearanceTool.jsx
src/components/table/toolbar/FogTool.jsx
src/components/table/toolbar/MapsTool.jsx
src/components/table/toolbar/NpcTool.jsx
src/components/table/toolbar/PlayersTool.jsx
src/components/table/toolbar/RulerTool.jsx
src/components/table/toolbar/useClickOutside.js
```

En la próxima fase revisamos si `Toolbar.jsx` superior todavía necesita alguna de esas herramientas. Si no, se mueven a `legacy/` o se eliminan.
