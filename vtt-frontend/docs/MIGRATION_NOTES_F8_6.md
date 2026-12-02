# FASE F.8.6 — Legacy cleanup controlado

## Archivos incluidos

- `src/components/table/gm-panel/tools/NpcManager.jsx`
- `src/components/table/gm-panel/tools/NpcManager.module.css`

## Cambio principal

`NpcManager.jsx` ya no importa estilos desde:

```txt
src/components/table/left-panel/LeftGmPanel.module.css
```

Ahora usa:

```txt
src/components/table/gm-panel/tools/NpcManager.module.css
```

Esto permite mover `left-panel/` a legacy sin romper `NpcManager`.

## Después de reemplazar

Ejecutar:

```bash
grep -R "left-panel" src
```

El resultado esperado ya no debería incluir `NpcManager.jsx`.

## Movimiento legacy recomendado

No borrar todavía. Mover carpetas a legacy:

```bash
mkdir -p src/components/table/legacy
mv src/components/table/left-panel src/components/table/legacy/left-panel
mv src/components/table/map-manager src/components/table/legacy/map-manager
```

Para `toolbar/`, todavía conviene esperar porque el Toolbar superior actual vive ahí:

```txt
src/components/table/toolbar/Toolbar.jsx
src/components/table/toolbar/AppearanceTool.jsx
src/components/table/toolbar/RulerTool.jsx
src/components/table/toolbar/useClickOutside.js
```

Más adelante se puede migrar a `src/components/table/topbar/`.

## Verificación

```bash
grep -R "left-panel" src
grep -R "map-manager" src
grep -R "MapEditToolbar" src
```
