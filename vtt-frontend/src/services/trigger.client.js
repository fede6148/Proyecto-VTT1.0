// ── src/services/trigger.client.js ────────────────────────────
/**
 * trigger.client.js — Capa HTTP para la gestión de triggers.
 *
 * ESTADO: STUB — sin endpoints definitivos en el backend todavía.
 *
 * Cuando el backend implemente las rutas REST, reemplazar cada
 * función marcada con TODO por la llamada real a la API.
 *
 * RESPONSABILIDAD DE ESTE ARCHIVO:
 *   - CRUD de triggers (crear, leer, actualizar, eliminar)
 *   - Nada de lógica de ejecución — eso vive en trigger.executor.js
 *   - Nada de tiempo real — eso vive en socket/emitters.js
 *
 * SEPARACIÓN DE CAPAS:
 *   trigger.client.js   → HTTP REST  (este archivo)
 *   trigger.executor.js → Lógica cliente + emite socket
 *   socket/emitters.js  → emitTriggerExecute (tiempo real)
 *   vtt-backend/        → Ejecuta acciones, persiste estado
 */

// import { api } from '@/api/axios';  // ← descomentar cuando haya endpoints reales

// ─────────────────────────────────────────────────────────────
// LECTURA
// ─────────────────────────────────────────────────────────────

/**
 * Obtener todos los triggers de una región.
 *
 * TODO: GET /regions/:regionId/triggers
 *       o    GET /triggers?regionId=:regionId
 *
 * @param {string} _regionId
 * @returns {Promise<object[]>}
 */
export const getTriggersByRegion = async (_regionId) => {
  // TODO: return api.get(`/regions/${_regionId}/triggers`);
  console.warn('[trigger.client] getTriggersByRegion — endpoint no implementado');
  return [];
};

/**
 * Obtener un trigger por su id.
 *
 * TODO: GET /triggers/:triggerId
 *
 * @param {string} _triggerId
 * @returns {Promise<object|null>}
 */
export const getTriggerById = async (_triggerId) => {
  // TODO: return api.get(`/triggers/${_triggerId}`);
  console.warn('[trigger.client] getTriggerById — endpoint no implementado');
  return null;
};

// ─────────────────────────────────────────────────────────────
// ESCRITURA
// ─────────────────────────────────────────────────────────────

/**
 * Crear un trigger asociado a una región.
 *
 * TODO: POST /regions/:regionId/triggers
 *       body: TriggerSchema (ver vtt-backend/models/Trigger)
 *
 * @param {string} _regionId
 * @param {object} _triggerData
 * @returns {Promise<object|null>}
 */
export const createTrigger = async (_regionId, _triggerData) => {
  // TODO: return api.post(`/regions/${_regionId}/triggers`, _triggerData);
  console.warn('[trigger.client] createTrigger — endpoint no implementado');
  return null;
};

/**
 * Actualizar un trigger existente.
 *
 * TODO: PATCH /triggers/:triggerId
 *       body: Partial<TriggerSchema>
 *
 * @param {string} _triggerId
 * @param {object} _updates
 * @returns {Promise<object|null>}
 */
export const updateTrigger = async (_triggerId, _updates) => {
  // TODO: return api.patch(`/triggers/${_triggerId}`, _updates);
  console.warn('[trigger.client] updateTrigger — endpoint no implementado');
  return null;
};

/**
 * Eliminar un trigger.
 *
 * TODO: DELETE /triggers/:triggerId
 *
 * @param {string} _triggerId
 * @returns {Promise<boolean>}
 */
export const deleteTrigger = async (_triggerId) => {
  // TODO: return api.delete(`/triggers/${_triggerId}`);
  console.warn('[trigger.client] deleteTrigger — endpoint no implementado');
  return false;
};

// ─────────────────────────────────────────────────────────────
// OPERACIONES BULK (opcionales, para GM panel)
// ─────────────────────────────────────────────────────────────

/**
 * Reemplazar todos los triggers de una región de una vez.
 * Útil para el editor de regiones del GM.
 *
 * TODO: PUT /regions/:regionId/triggers
 *       body: TriggerSchema[]
 *
 * @param {string} _regionId
 * @param {object[]} _triggers
 * @returns {Promise<object[]>}
 */
export const replaceRegionTriggers = async (_regionId, _triggers) => {
  // TODO: return api.put(`/regions/${_regionId}/triggers`, _triggers);
  console.warn('[trigger.client] replaceRegionTriggers — endpoint no implementado');
  return [];
};
