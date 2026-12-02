# FASE I.6.4 — Initiative toolbar compact UI

## Objetivo

Ajustar el tamaño visual de la iniciativa en el toolbar para que sea proporcional al resto de botones.

## Diagnóstico

El toolbar base usa botones de aproximadamente:

```txt
height: 34px
min-width: 34px
```

Pero la iniciativa tenía:

```txt
initiativeCurrentBtn: height 50px
initiativeNextBtn: height 50px
initiativeEndBtn: height 50px
popover: 646px
rows: 74px
```

Eso hacía que quedara desproporcionada respecto del resto de la página.

## Archivos reemplazados

```txt
vtt-frontend/src/components/table/Toolbar.module.css
vtt-frontend/src/components/table/topbar/InitiativeTool.jsx
```

## Cambios

Se agrega un bloque final de override CSS para Initiative 2.0:

```txt
- Botón actual: 34px alto
- Botón Siguiente: 34px alto
- Botón Finalizar: 34x34px
- Popover: 460px ancho
- Lista con scroll interno
- Filas: 50px aprox.
- Inputs: 54x28px
- Botón dado: 28x28px
- Badges compactos
- Responsive para pantallas menores a 900px
```

## No se tocó

```txt
- lógica de InitiativeTool.jsx
- stores
- sockets
- backend
```

## Prueba esperada

```txt
1. Abrir la mesa.
2. Ver toolbar con combate activo.
3. El bloque de iniciativa debe tener altura similar al resto.
4. Siguiente y Finalizar no deben verse gigantes.
5. Al abrir la lista, debe ser compacta con scroll interno.
