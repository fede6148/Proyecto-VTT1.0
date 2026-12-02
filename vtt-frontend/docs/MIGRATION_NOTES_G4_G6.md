# FASE G.4-G.6 — Frontend Creature Compendium

## Archivos nuevos

```txt
src/api/compendium.api.js
src/store/compendium.store.js
src/components/table/gm-panel/popovers/CompendiumPopover.jsx
src/components/table/gm-panel/tools/CompendiumTool.jsx
```

## Archivos reemplazados

```txt
src/components/table/gm-panel/GMPanelToolbar.jsx
src/components/table/gm-panel/tools/index.js
```

## Qué hace

Agrega un botón nuevo al GM Panel:

```txt
📚 Compendium
```

Desde ese panel se puede:

```txt
- Listar criaturas
- Buscar por texto
- Filtrar por categoría
- Crear criatura
- Editar criatura
- Eliminar criatura
- Spawnear criatura en el mapa activo usando col/row
```

## Requisito previo

Debe estar aplicada la fase backend:

```txt
FASE G.1-G.3 — Backend Creature Compendium
```

## Importante

El spawn por ahora funciona con coordenadas manuales.

Luego se puede evolucionar a:

```txt
G.7 — Drag & Drop desde Compendium al mapa
G.8 — Agregar criatura a Encounter directamente
```

## Validación sugerida

```bash
grep -R "Compendium" src
grep -R "compendium" src
npm run dev
```

En la mesa, como GM:

```txt
GM Panel lateral → 📚 Compendium → Nueva criatura → Spawn
```
