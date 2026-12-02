# FASE G.8.2 — Fix backend encounterId en tokens

## Archivo reemplazado

```txt
src/sockets/token.socket.js
```

## Qué corrige

- `token:create` ahora persiste `encounterId`.
- `token:update` ahora permite actualizar `encounterId`.
- `encounterId: ''` se normaliza a `null`.
- Si un token pasa a estar vinculado a `characterId` u `ownerId`, se limpia:
  - `encounterId`
  - `visibilityGroup`
  - `isVisible` queda `true`

## Por qué era necesario

El frontend ya enviaba:

```js
{
  encounterId,
  visibilityGroup,
  isVisible
}
```

pero el backend filtraba `encounterId` en `token:update`, porque no estaba dentro de `allowedForGM`.

## Validación

Después de reemplazar el archivo, reiniciar backend y probar:

1. Click derecho sobre NPC.
2. Editar token.
3. Cambiar Encuentro.
4. Guardar.
5. Refrescar/sync.
6. Verificar que el token mantiene el nuevo encuentro.

Comandos útiles:

```bash
grep -n "encounterId" src/sockets/token.socket.js
grep -R "datalist id=.*encounter" src/components/table
```

El único `datalist` que todavía puede aparecer es:

```txt
src/components/table/topbar/NpcTool.jsx
```

Si ya no se usa, mover a legacy:

```bash
mkdir -p src/components/table/legacy/topbar
mv src/components/table/topbar/NpcTool.jsx src/components/table/legacy/topbar/NpcTool.jsx
```
