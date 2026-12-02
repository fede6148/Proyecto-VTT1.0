# FASE I.4.4 — Fix ruta real del Toolbar

## Corrección

La ruta correcta del toolbar superior es:

```txt
src/components/table/topbar/Toolbar.jsx
```

No:

```txt
src/components/table/toolbar/Toolbar.jsx
```

## Archivos reemplazados / agregados

```txt
src/components/table/topbar/Toolbar.jsx
src/components/table/topbar/InitiativeTool.jsx
src/components/table/Toolbar.jsx
src/socket/emitters.js
```

## Compatibilidad

Se mantiene:

```txt
src/components/table/Toolbar.jsx
```

como puente para imports antiguos:

```js
export { Toolbar } from './topbar/Toolbar';
```

## Resultado esperado

El botón ⚔ del topbar pasa a ser un dropdown integrado:

```txt
Cerrado:
- Turno actual
- Botón siguiente

Abierto:
- Lista de participantes
- Ronda
- Turno actual
- Tirar faltantes
- Siguiente
- Finalizar
```
