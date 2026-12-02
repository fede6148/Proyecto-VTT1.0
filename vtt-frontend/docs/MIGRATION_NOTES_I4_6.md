# FASE I.4.6 — Limpieza real de imports, sin puentes

## Cambios funcionales

Se corrigen los imports reales detectados por grep:

```js
import { RightPanel } from '@/components/table/panels/RightPanel';
import { Toolbar } from '@/components/table/topbar/Toolbar';
```

Archivo reemplazado:

```txt
src/pages/TablePage.jsx
```

## Cambios de limpieza

Se corrigen comentarios internos que todavía decían:

```txt
src/components/table/toolbar/...
```

por:

```txt
src/components/table/topbar/...
```

Estos comentarios no rompían Vite, pero confundían al revisar el árbol.

## Si aplicaste el paquete de puentes anterior

Podés borrar estos archivos puente, porque ya no deberían ser necesarios:

```txt
src/components/table/RightPanel.jsx
src/components/table/InitiativeTracker.jsx
src/components/table/TokenPanel.jsx
src/components/table/Toolbar.jsx
```

Importante: borrarlos solo después de confirmar que `grep` ya no devuelve imports viejos.

## Verificación

Ejecutar:

```bash
grep -R "@/components/table/RightPanel" src
grep -R "@/components/table/InitiativeTracker" src
grep -R "@/components/table/TokenPanel" src
grep -R "@/components/table/Toolbar" src
grep -R "components/table/toolbar" src
```

Resultado esperado:

```txt
sin resultados funcionales
```

Puede quedar algún archivo dentro de `legacy/`, pero no debería importarse desde el código activo.
