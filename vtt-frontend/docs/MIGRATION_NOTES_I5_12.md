# FASE I.5.12 — Sincronizar HP de iniciativa también desde token:update

## Objetivo

Mantener la opción 3:

```txt
Cuando cambia la vida de un token, sincronizar sólo los sistemas que necesitan ese estado.
```

## Diagnóstico

Ya existía sincronización correcta en:

```txt
token:hp
```

Flujo:

```txt
token:hp
→ actualiza Token.hp
→ syncTokenHpToInitiative()
→ emitInitiativeState()
```

Pero `token:update` también puede modificar:

```txt
hp
conditions
```

y no estaba llamando a `syncTokenHpToInitiative()`.

Eso significa que si un panel/modal edita vida usando `token:update`, la lista de iniciativa podía quedar con HP viejo.

## Archivos reemplazados

```txt
vtt-backend/src/services/initiative.service.js
vtt-backend/src/sockets/token.socket.js
```

## Cambios

### token.socket.js

En `token:update`, después de actualizar el token y sincronizar visión:

```js
const shouldSyncInitiative =
  patch.hp !== undefined ||
  patch.conditions !== undefined;

if (shouldSyncInitiative) {
  const initiativeCombat =
    await initiativeService.syncTokenHpToInitiative({
      campaignId,
      token: updated,
    });

  if (initiativeCombat) {
    initiativeService.emitInitiativeState(
      io,
      campaignId,
      initiativeCombat
    );
  }
}
```

## No se tocó

```txt
- nextTurn()
- turnOrder
- getOrderedCombatants()
- toPlainEntry()
- InitiativeCombat.js
- Frontend
```

## Comportamiento esperado

```txt
1. Si HP cambia por token:hp:
   - Iniciativa se actualiza.

2. Si HP cambia por token:update:
   - Iniciativa también se actualiza.

3. Si un combatiente queda con HP 0:
   - La lista muestra skipped/HP 0.
   - Al pulsar Siguiente, nextTurn lo salta.

4. No avanza automáticamente si el combatiente actual cae a 0.
   - El GM sigue controlando cuándo pasar turno.
```
