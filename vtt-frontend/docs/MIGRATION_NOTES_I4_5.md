# FASE I.4.5 — Fix de imports de compatibilidad

## Errores corregidos

```txt
Failed to resolve import "@/components/table/RightPanel" from "src/pages/TablePage.jsx"
Failed to resolve import "./Toolbar.module.css" from "src/components/table/topbar/InitiativeTool.jsx"
```

## Causa

Durante el refactor anterior, varios componentes se movieron:

```txt
RightPanel → src/components/table/panels/RightPanel.jsx
Toolbar.module.css → src/components/table/Toolbar.module.css
```

pero `TablePage.jsx` todavía usa imports antiguos.

## Archivos agregados / reemplazados

```txt
src/components/table/RightPanel.jsx
src/components/table/InitiativeTracker.jsx
src/components/table/TokenPanel.jsx
src/components/table/topbar/InitiativeTool.jsx
```

## Qué hace

Agrega archivos puente:

```js
export { RightPanel } from './panels/RightPanel';
export { InitiativeTracker } from './panels/InitiativeTracker';
export * from './panels/TokenPanel';
```

Y corrige en `InitiativeTool.jsx`:

```js
import styles from '../Toolbar.module.css';
```

## Resultado esperado

Vite debería dejar de tirar 500 por esos imports.
