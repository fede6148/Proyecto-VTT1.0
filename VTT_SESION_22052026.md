# VTT Personal — Resumen de sesión 22/05/2026

> Usá este documento junto con `VTT_PROYECTO_RESUMEN.md` al inicio de un nuevo chat.
> Cubre TODO lo trabajado hasta esta sesión, incluyendo los nuevos requerimientos de UI.

---

## Requerimientos de diseño confirmados (esta sesión)

El GM definió la arquitectura definitiva de la interfaz. Esto es la referencia canónica para el resto del desarrollo.

### Toolbar superior (barra horizontal)

Botones de herramientas canvas:
- `↖` Seleccionar / Mover
- `📍` Señalar (ping)
- `📏` Medir distancia
- `👁` Revelar niebla *(GM only)*
- `🌫` Ocultar niebla *(GM only)*

Botones de control GM (con estado on/off):
- **Niebla** Activa / Inactiva — toggle con dot de color
- **Iluminación** General / Puntual — toggle
- **NPC** Mostrar / Ocultar — toggle

Botones de panel:
- `🖼` Assets (todos los usuarios)
- `🗺 ▾` Gestión de Mapas — **dropdown** (solo GM)

### Dropdown Gestión de Mapas (3 vistas)

**Vista raíz — menú principal:**
1. 🏠 Sala de Espera → activa el mapa default, mueve tokens de players
2. 📋 Mapas Cargados → navega a lista
3. ➕ Crear Nuevo Mapa → navega a formulario de creación

**Vista: Mapas Cargados:**
- Cada mapa muestra: thumbnail (`map.imageUrl`), nombre, dimensiones
- Botones por mapa: ▶ Activar · ✏ Editar · 🗑 Eliminar
- Al activar → tokens de players pasan al Spawn configurado del mapa
- Al editar → abre Vista de Edición dentro del dropdown

**Vista: Editar Mapa:**
- Aviso de que jugadores pasan a Sala de Espera mientras se edita
- Toolbar vertical con 8 opciones:
  - 🖼 Cargar / Cambiar imagen
  - 🚫 Quitar imagen (vuelve a default)
  - ⊞ Ajustar imagen y grilla
  - 🧱 Dibujar paredes y puertas
  - 💡 Iluminación (general / puntual / dinámica)
  - 🟢 Seleccionar área Spawn jugadores
  - 🔴 Seleccionar área/s Spawn NPCs
  - 📦 Insertar assets 2D
- Formulario: nombre, cols, rows + botón Guardar

**Vista: Crear Nuevo Mapa:**
- Zona drag & drop de imagen (con preview, opcional)
- Campos: nombre, cols, rows
- Checkbox: Activar al crear
- Si hay imagen → sube como asset `map` y asocia al mapa

### Menú contextual clic derecho sobre token (TokenContextMenu)

Posición absoluta en pantalla, cierra al clickear afuera.

Opciones:
- 📋 Planilla de stats → abre TokenStatsSheet (modal)
- ✏️ Editar token → abre TokenEditModal
- ⬛ Tamaño → sub-grilla con opciones 1×1 / 2×2 / 3×3 / 4×4
- 📋 Duplicar → sub-fila con botones ×1 / ×2 / ×3 / ×5
- 🗑 Eliminar token *(danger, con confirm nativo)*

### Planilla de stats (TokenStatsSheet)

Modal completa con:
- Thumbnail, barra HP, CA / Velocidad / Iniciativa
- Grid 6 características: FUE / DES / CON / INT / SAB / CAR + modificador calculado
- En modo edición: CA, Velocidad, Iniciativa, Percepción pasiva
- Condiciones activas (badges)
- Notas / descripción (textarea en edición)
- Botón "Editar stats" (GM only)

### TokenEditModal

Modal de edición completa:
- Thumbnail live (preview de imageUrl) + campo URL
- Nombre, HP actual / máximo, Tamaño, Radio de visión
- Checkbox "Token de jugador"
- Selector de condiciones como pills toggleables

---

## Archivos entregados en esta sesión

| Archivo | Destino | Estado |
|---|---|---|
| `MapManagerPanel.jsx` | `src/components/table/MapManagerPanel.jsx` | ✅ Listo para copiar |
| `MapManagerPanel.module.css` | `src/components/table/MapManagerPanel.module.css` | ✅ Listo |
| `Toolbar.jsx` | `src/components/table/Toolbar.jsx` | ✅ Listo |
| `Toolbar.module.css` | `src/components/table/Toolbar.module.css` | ✅ Listo |
| `TokenPanel.jsx` | `src/components/table/TokenPanel.jsx` | ✅ Listo |
| `TokenPanel.module.css` | `src/components/table/TokenPanel.module.css` | ✅ Listo |

### Cambios de API de componentes — importante al integrar

**`MapManagerPanel.jsx` ahora exporta tres cosas:**
```js
// Dropdown (el nuevo componente principal — úsalo en Toolbar)
export function MapManagerDropdown({ campaignId, isGM, isOpen, onClose, anchorRef })

// Sidebar de edición (para renderizar sobre el canvas desde TablePage)
export function MapEditToolbar({ onClose, isGM })

// Wrapper backwards-compat (delega a MapManagerDropdown)
export function MapManagerPanel({ campaignId, isGM, isOpen, onClose })
```

**`Toolbar.jsx` ya no renderiza `MapManagerPanel` como modal separado.**
Ahora renderiza `MapManagerDropdown` posicionado relativo al botón `🗺`.
El import de `MapManagerPanel` queda como named import de `./MapManagerPanel`.

**`TokenPanel.jsx` ahora exporta:**
```js
export function TokenContextMenu({ token, x, y, campaignId, onClose, isGM })
export function CreateTokenModal({ isOpen, onClose, campaignId, mapId, col, row })
export function TokenInfoPanel({ campaignId, isGM })
// (TokenStatsSheet y TokenEditModal son internos, se abren desde TokenContextMenu)
```

**`GameCanvas.jsx` debe integrarse con `TokenContextMenu`:**
El `onContextMenu` actual abre `CreateTokenModal` cuando no hay token en la celda.
Hay que bifurcar: si hay token → `TokenContextMenu`; si no hay token (y es GM) → `CreateTokenModal`.
Ver sección "Integración pendiente en GameCanvas" más abajo.

---

## Fix aplicado: `map.backgroundUrl` → `map.imageUrl`

En `MapManagerPanel.jsx` (vista de lista), el badge de imagen ahora usa `map.imageUrl`.
El campo correcto en el backend siempre fue `imageUrl`.
El badge `map.backgroundUrl` del código anterior nunca se mostraba.

---

## Integración pendiente en GameCanvas.jsx

`GameCanvas.jsx` **no fue modificado** en esta sesión. Requiere dos cambios para conectar todo:

### 1. Bifurcar el clic derecho

```jsx
// En GameCanvas.jsx — importar TokenContextMenu
import { CreateTokenModal, TokenInfoPanel, TokenContextMenu } from '@/components/table/TokenPanel';

// Estado nuevo
const [contextMenu, setContextMenu] = useState(null); // { token, x, y }

// Modificar onContextMenu:
const onContextMenu = (e) => {
  e.preventDefault();
  const { mx, my }  = getCanvasPos(e);
  const { col, row } = screenToCell(mx, my);
  const token = getTokenAt(col, row);

  if (token) {
    // Clic derecho sobre token → menú contextual
    setContextMenu({ token, x: e.clientX, y: e.clientY });
    return;
  }

  // Clic derecho en celda vacía → crear token (solo GM)
  if (!isGM) return;
  const { activeMap } = useMapStore.getState();
  if (!activeMap) return;
  if (col < 0 || row < 0 || col >= activeMap.cols || row >= activeMap.rows) return;
  const mapId = activeMap._id ?? activeMap.id;
  setCreateModal({ col, row, mapId });
};

// En el JSX, agregar junto a CreateTokenModal:
{contextMenu && (
  <TokenContextMenu
    token={contextMenu.token}
    x={contextMenu.x}
    y={contextMenu.y}
    campaignId={campaignId}
    isGM={isGM}
    onClose={() => setContextMenu(null)}
  />
)}
```

### 2. Herramientas fog/ping/measure

Los botones ya están en Toolbar y cambian `activeTool` en `ui.store`.
El cursor del canvas ya responde vía `data-tool`.
Falta implementar los handlers en `onMouseDown`:

```js
// En onMouseDown, agregar casos:
if (e.button === 0 && activeTool === 'fog:reveal') {
  // emitFogReveal(campaignId, { col, row, radius: 1 })
  return;
}
if (e.button === 0 && activeTool === 'fog:hide') {
  // emitFogHide(campaignId, { col, row, radius: 1 })
  return;
}
if (e.button === 0 && activeTool === 'measure') {
  // Iniciar medición — guardar punto de inicio en measureRef
  return;
}
```

Para fog:reveal/hide se necesita ver qué emitter existe en `emitters.js`
(`fog:reveal` y `fog:reset` están en el socket, falta `fog:hide` individual por celda).

---

## Estado de los 8 puntos originales

| # | Descripción | Estado |
|---|---|---|
| 1 | Tokens: imagen por drag/drop | ⏳ Pendiente — integrar con AssetPanel (ya resuelto en sesión anterior) |
| 2 | Tokens: menú clic derecho | ✅ Entregado — `TokenContextMenu` en `TokenPanel.jsx` |
| 3 | Mapa: ajuste de grilla | ✅ Parcial — formulario cols/rows en vista Editar Mapa. Falta: ajuste visual interactivo en canvas |
| 4 | Tokens: asignar a jugadores | ⏳ Pendiente — requiere revisar modelo backend (`ownerId`/`assignedTo` en `token.js`) |
| 5 | Toolbar: botones fog/ping/measure | ✅ UI entregada — falta conectar handlers en `GameCanvas.jsx` |
| 6 | Assets: asignar a mapas y tokens | ✅ Entregado sesión anterior (`AssetPanel.jsx`) |
| 7 | Miniaturas en panel de mapas | ✅ Entregado — `map.imageUrl` + `<img>` thumbnail en cada card |
| 8 | Sistema de paredes / fog of war | ⏳ Pendiente — complejidad alta, requiere `renderer.js` y modelo backend |

---

## Sugerencia de orden para la próxima sesión

### Prioridad inmediata (una sesión)

**1. Integrar `TokenContextMenu` en `GameCanvas.jsx`**
Es el único archivo que falta tocar para que el menú de clic derecho funcione.
Solo necesitás pedir `GameCanvas.jsx` (ya lo tenés del contexto anterior).
Cambio quirúrgico, riesgo bajo.

**2. Conectar herramientas fog/ping/measure en `GameCanvas.jsx`**
Mismo archivo, misma sesión. Hay que ver `emitters.js` para confirmar qué eventos existen.
Pedir: `GameCanvas.jsx` + `emitters.js`.

### Prioridad media

**3. Punto 1 — Imagen por drag/drop en token**
El flujo natural ahora es: subir imagen al AssetPanel → asignarla al token desde allí (ya funciona).
Para drag/drop directo al crear: agregar zona de drop en `CreateTokenModal` dentro de `TokenPanel.jsx`.

**4. Punto 4 — Asignación de tokens a jugadores**
Revisar modelo backend `token.js` para confirmar si existe `ownerId`/`assignedTo`.
Si existe: agregar selector de miembro de campaña en `TokenEditModal`.
Si no existe: agregar el campo en el modelo antes de tocar el frontend.

### Prioridad baja / complejo

**5. Punto 3 — Ajuste visual interactivo de grilla**
El formulario de cols/rows existe. Lo que falta es que al cambiar cols/rows
el canvas muestre un preview en tiempo real de cómo queda la grilla sobre la imagen.
Requiere cambios en `renderer.js` (modo "preview") y comunicación desde el panel al canvas.

**6. Punto 8 — Paredes y fog of war por geometría**
El más complejo del proyecto. Implica:
- Herramienta de dibujo de segmentos en el canvas (`GameCanvas.jsx`, `renderer.js`)
- Nuevo modelo en backend para almacenar geometría de paredes
- Algoritmo de raycasting para calcular visibilidad por token
Recomendación: dejarlo para cuando los demás puntos estén resueltos.

---

## Archivos clave para la próxima sesión

Según el punto a atacar, pedir estos archivos:

| Punto | Archivos necesarios |
|---|---|
| Integrar TokenContextMenu + fog tools | `GameCanvas.jsx`, `emitters.js` |
| Asignación tokens a jugadores | `token.js` (backend), `TokenPanel.jsx` |
| Ajuste visual grilla | `renderer.js`, `GameCanvas.jsx` |
| Paredes / fog | `renderer.js`, `GameCanvas.jsx`, modelo backend |

---

## Notas de arquitectura importantes

- El campo de imagen de fondo en el backend es `imageUrl` (nunca `backgroundUrl`).
- `MapManagerDropdown` se posiciona relativo a su wrapper en Toolbar — el wrapper debe tener `position: relative`.
- `TokenContextMenu` usa `position: fixed` con coordenadas `e.clientX / e.clientY` — correcto para que no quede cortado por el canvas.
- Los toggles de Niebla / Iluminación / NPC en Toolbar son **estado local de UI por ahora** — hay que conectarlos a emitters/socket cuando se implemente la lógica real.
- `MapEditToolbar` (sidebar de edición sobre el canvas) está listo como componente pero **no está integrado en `TablePage.jsx`** — hay que agregar un estado `isEditingMap` y renderizarlo condicionalmente sobre el canvas.
