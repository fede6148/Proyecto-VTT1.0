# FASE H.3.1 — Fix selección de Spawn Area

## Archivo reemplazado

```txt
src/components/table/gm-panel/tools/maps/PartyTransferView.jsx
```

## Qué corrige

El Spawn Area ahora se puede elegir correctamente desde el preview.

Cambios:

```txt
- El preview usa onPointerDown además de onClick.
- Se evita que capas internas bloqueen el click.
- Se agrega grilla visual encima del preview.
- El marcador se actualiza inmediatamente.
- Se agrega botón Centro.
- Se mantiene edición manual Col/Row.
```

## Uso

```txt
1. Abrir Jugadores.
2. Elegir mapa destino.
3. Click en el preview del mapa en la zona deseada.
4. Ver que el marcador ✦ se mueve.
5. Guardar Spawn Area.
6. Transferir jugadores.
```

## Nota

Si el backend todavía no persiste spawnCol/spawnRow en el modelo Map, el marcador se moverá en UI pero no quedará guardado después de recargar. En ese caso hay que ajustar el modelo/controlador de mapas.
