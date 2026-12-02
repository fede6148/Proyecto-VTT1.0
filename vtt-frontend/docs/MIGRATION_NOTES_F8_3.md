# FASE F.8.3 — Migración Maps / Scene

## Archivos nuevos/migrados

Copiar estos archivos al proyecto respetando rutas:

```txt
src/components/table/gm-panel/tools/maps/MapsTool.jsx
src/components/table/gm-panel/tools/maps/MapManagerDropdown.jsx
src/components/table/gm-panel/tools/maps/MenuView.jsx
src/components/table/gm-panel/tools/maps/MapListView.jsx
src/components/table/gm-panel/tools/maps/CreateMapView.jsx
src/components/table/gm-panel/tools/maps/EditMapView.jsx
src/components/table/gm-panel/tools/maps/PartyTransferView.jsx
src/components/table/gm-panel/tools/maps/index.js
src/components/table/gm-panel/popovers/ScenePopover.jsx
src/components/table/gm-panel/GMPanelToolbar.module.css
```

## Cambio principal

`ScenePopover.jsx` deja de importar:

```js
@/components/table/toolbar/MapsTool
```

y ahora importa:

```js
@/components/table/gm-panel/tools/maps/MapsTool
```

## Estado de map-manager

No borrar todavía:

```txt
src/components/table/map-manager/
```

Queda como legacy temporal hasta confirmar que no existan imports activos.

## Qué probar

1. Abrir GMPanelToolbar > Escena.
2. Abrir Gestión de mapas.
3. Crear mapa.
4. Listar mapas.
5. Activar mapa.
6. Editar mapa.
7. Mover party a otro mapa.
8. Confirmar que no se abre LeftGmPanel.
