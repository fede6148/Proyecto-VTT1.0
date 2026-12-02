// ── src/canvas/trigger.executor.js ────────────────────────────
/**
 * TriggerExecutor — motor genérico de ejecución de triggers.
 *
 * Desacoplado de regiones. Cualquier sistema (región, puerta,
 * luz, combate) puede disparar un trigger pasando el contexto
 * correcto.
 *
 * FLUJO:
 *   1. evaluateCondition()  → ¿se cumple la condición?
 *   2. checkPolicy()        → ¿la política de ejecución lo permite?
 *   3. checkCooldown()      → ¿pasó el cooldown?
 *   4. execute()            → emitir trigger:execute al servidor
 *   5. recordExecution()    → registrar en log local
 *
 * El servidor es quien ejecuta las acciones con efectos de red
 * (revelar fog, cambiar luces, enviar mensajes). El frontend solo
 * evalúa la condición y emite el evento.
 */

import { useMapStore }  from '@/store/map.store';
import { useAuthStore } from '@/store/auth.store';
import { emitTriggerExecute } from '@/socket/emitters';

// ─── Cache de cooldowns ───────────────────────────────────────
// Map<`${triggerId}_${tokenId}`, lastExecutedAt: number>
const _cooldownCache = new Map();

// ─── Cache de ejecuciones únicas (para policies once_per_*) ──
// Map<`${triggerId}_${policyKey}`, true>
const _executionCache = new Map();

// ─── API principal ────────────────────────────────────────────

/**
 * Intentar ejecutar un trigger.
 *
 * @param {object} params
 * @param {string} params.source      'region' | 'door' | 'light' | etc.
 * @param {string} params.sourceId    id de la entidad que disparó el trigger
 * @param {object} params.trigger     objeto TriggerSchema completo
 * @param {string} params.tokenId     id del token que causó el disparo
 * @param {string} params.campaignId
 * @param {string} params.event       'enter' | 'exit' | 'while_inside'
 * @returns {boolean} true si se ejecutó, false si fue bloqueado
 */
export const tryExecuteTrigger = (params) => {
  const { source, sourceId, trigger, tokenId, campaignId, event } = params;

  if (!trigger?.enabled) return false;
  if (trigger.event !== event) return false;

  // 1. Evaluar condición
  const context = buildContext(tokenId);
  if (!evaluateCondition(trigger.condition, context)) return false;

  // 2. Verificar política de ejecución
  if (!checkPolicy(trigger, tokenId, campaignId)) return false;

  // 3. Verificar cooldown
  if (!checkCooldown(trigger, tokenId)) return false;

  // 4. Emitir al servidor
  emitTriggerExecute({
    campaignId,
    source,
    sourceId,
    triggerId: trigger.id,
    tokenId,
    event,
    // Acciones ordenadas por prioridad
    actions: [...(trigger.actions ?? [])].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0)),
  });

  // 5. Registrar ejecución local
  recordExecution(trigger, tokenId, campaignId);

  return true;
};

// ─── Evaluador de condiciones ─────────────────────────────────

/**
 * Evalúa recursivamente un árbol de condiciones.
 * @param {object} condition  ConditionSchema
 * @param {object} context    { token, role, campaignVars }
 * @returns {boolean}
 */
export const evaluateCondition = (condition, context) => {
  if (!condition) return true;

  // ── Nodo compound ──
  if (condition.operator === 'AND') {
    return (condition.rules ?? []).every(r => evaluateCondition(r, context));
  }
  if (condition.operator === 'OR') {
    return (condition.rules ?? []).some(r => evaluateCondition(r, context));
  }

  // ── Nodo hoja ──
  switch (condition.type) {
    case 'always':
      return true;

    case 'token_role': {
      const val = condition.value;
      if (val === 'any') return true;
      return context.role === val;
    }

    case 'token_type': {
      const val = condition.value;
      if (val === 'any') return true;
      return (context.token?.type ?? 'pc') === val;
    }

    case 'token_id':
      return context.token?._id === condition.value ||
             context.token?.id  === condition.value;

    case 'campaign_var': {
      const vars = context.campaignVars ?? {};
      return vars[condition.key] === condition.value;
    }

    default:
      console.warn('[TriggerExecutor] Condición desconocida:', condition.type);
      return false;
  }
};

// ─── Verificación de política ─────────────────────────────────

const checkPolicy = (trigger, tokenId, campaignId) => {
  const policy = trigger.executionPolicy ?? 'always';

  switch (policy) {
    case 'always':
      return true;

    case 'once_per_campaign': {
      const key = `${trigger.id}_campaign_${campaignId}`;
      return !_executionCache.has(key);
    }

    case 'once_per_player': {
      const user = useAuthStore.getState().user;
      const key  = `${trigger.id}_player_${user?._id ?? user?.id}`;
      return !_executionCache.has(key);
    }

    case 'once_per_token': {
      const key = `${trigger.id}_token_${tokenId}`;
      return !_executionCache.has(key);
    }

    case 'on_cooldown':
      return true; // el cooldown se maneja en checkCooldown()

    default:
      return true;
  }
};

// ─── Verificación de cooldown ─────────────────────────────────

const checkCooldown = (trigger, tokenId) => {
  if (!trigger.cooldown || trigger.executionPolicy !== 'on_cooldown') return true;

  const { type, ms } = trigger.cooldown;
  const now = Date.now();

  let key;
  switch (type) {
    case 'per_token':   key = `${trigger.id}_${tokenId}`; break;
    case 'per_region':  key = `${trigger.id}_region`;     break;
    case 'global':      key = `${trigger.id}_global`;     break;
    default:            key = `${trigger.id}_${tokenId}`;
  }

  const last = _cooldownCache.get(key) ?? 0;
  return (now - last) >= ms;
};

// ─── Registro de ejecución ────────────────────────────────────

const recordExecution = (trigger, tokenId, campaignId) => {
  const policy = trigger.executionPolicy ?? 'always';
  const now    = Date.now();

  // Registrar en cache de cooldown
  if (trigger.cooldown && policy === 'on_cooldown') {
    const { type } = trigger.cooldown;
    let key;
    switch (type) {
      case 'per_token':   key = `${trigger.id}_${tokenId}`; break;
      case 'per_region':  key = `${trigger.id}_region`;     break;
      case 'global':      key = `${trigger.id}_global`;     break;
      default:            key = `${trigger.id}_${tokenId}`;
    }
    _cooldownCache.set(key, now);
  }

  // Registrar en cache de política única
  switch (policy) {
    case 'once_per_campaign': {
      _executionCache.set(`${trigger.id}_campaign_${campaignId}`, true);
      break;
    }
    case 'once_per_player': {
      const user = useAuthStore.getState().user;
      _executionCache.set(`${trigger.id}_player_${user?._id ?? user?.id}`, true);
      break;
    }
    case 'once_per_token': {
      _executionCache.set(`${trigger.id}_token_${tokenId}`, true);
      break;
    }
  }
};

// ─── Construcción del contexto ────────────────────────────────

const buildContext = (tokenId) => {
  const { tokens, activeMap } = useMapStore.getState();
  const { user }              = useAuthStore.getState();
  const token                 = tokens[tokenId] ?? null;

  // Determinar rol del usuario
  // El token pertenece a un jugador si tiene userId
  const role = token?.userId
    ? (token.userId === (user?._id ?? user?.id) ? 'player' : 'other')
    : 'npc';

  return {
    token,
    role,
    campaignVars: activeMap?.campaignVars ?? {},
  };
};

// ─── Limpiar caches (al cambiar de campaña/mapa) ─────────────
export const clearTriggerCaches = () => {
  _cooldownCache.clear();
  _executionCache.clear();
};
