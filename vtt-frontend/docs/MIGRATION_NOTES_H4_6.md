# FASE H.4.6 — UX de transferencia: tooltips y selector temático

## Archivos reemplazados

```txt
src/components/table/gm-panel/tools/maps/PartyTransferView.jsx
```

## Cambios

```txt
- Los botones Todos/Ninguno, Mapa activo y Limpiar pasan debajo del título Tokens de jugador.
- Cada botón tiene explicación breve al pasar el mouse.
- El selector nativo de MAPA DESTINO se reemplaza por un dropdown custom oscuro.
- El dropdown usa variables del theme global.
- Se evita el menú blanco del navegador donde no se leían los mapas.
- Las filas de tokens quedan un poco más compactas.
```

## Tooltips agregados

```txt
Elegir Area Spawn:
Abre el mapa destino sin mover tokens. Luego doble click para guardar Spawn Area.

Todos:
Selecciona todos los tokens de jugador disponibles.

Ninguno:
Deselecciona todos los tokens de jugador.

Mapa activo:
Selecciona solo los tokens de jugador que están en el mapa activo actual.

Limpiar:
Quita toda la selección manual de tokens.

Toda la party:
Mueve todos los tokens de jugador al mapa destino, aunque no estén seleccionados.

Mover X:
Mueve solamente los tokens marcados con checkbox al mapa destino.
```
