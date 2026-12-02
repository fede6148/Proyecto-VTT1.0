# FASE F.8.2 — Auditoría map-manager + migración editor tools

## Archivos clasificados

### Tools reales del editor
Estos archivos son herramientas funcionales y pasan a `gm-panel/tools/`:

- WallToolPopover.jsx → `gm-panel/tools/WallTool.jsx`
- LightToolPopover.jsx → `gm-panel/tools/LightTool.jsx`
- RegionToolPopover.jsx → `gm-panel/tools/RegionTool.jsx`
- GridPopover.jsx → `gm-panel/tools/GridTool.jsx`

### Popovers contenedores nuevos
Estos archivos son contenedores del GM Panel y pasan a `gm-panel/popovers/`:

- WallPopover.jsx
- LightPopover.jsx
- RegionPopover.jsx
- GridPopover.jsx

### Hooks
Estos hooks pertenecen al nuevo GM Panel:

- useWallHistory.js → `gm-panel/hooks/useWallHistory.js`
- usePopoverStyle.js → `gm-panel/hooks/usePopoverStyle.js`

## Archivos que NO son tools del editor

Estos pertenecen a gestión de mapas / escena y deberían migrarse más adelante a `gm-panel/tools/maps/` o `gm-panel/tools/scene/`:

- MapManagerDropdown.jsx
- MenuView.jsx
- MapListView.jsx
- CreateMapView.jsx
- EditMapView.jsx
- PartyTransferView.jsx

## Legacy detectado

- MapEditToolbar.jsx ya debería quedar fuera del flujo.
- `map-manager/index.js` exporta componentes viejos y debe considerarse legacy cuando EditorPopover deje de importarlos.
- LeftGmPanel ya quedó fuera del flujo en F.8.1, pero todavía no debe borrarse hasta confirmar que no hay imports.

## Próximo paso recomendado

FASE F.8.3:
- Mover la gestión de mapas desde `map-manager` hacia `gm-panel/tools/maps/`.
- Reemplazar `MapsTool` legacy por `MapsPopover` + `MapsTool`.
- Dejar `map-manager` como carpeta legacy o eliminarla cuando todos los imports estén migrados.
