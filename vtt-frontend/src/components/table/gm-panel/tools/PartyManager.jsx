// ── src/components/table/gm-panel/tools/PartyManager.jsx ─────
import { useMemo } from 'react';
import { useMapStore } from '@/store/map.store';
import { useUiStore } from '@/store/ui.store';
import styles from '../GMPanelToolbar.module.css';

const getId = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return value._id || value.id || '';
};

const getUserDisplayName = (member) => {
  const user = member?.userId && typeof member.userId === 'object'
    ? member.userId
    : member;

  return (
    user?.name ||
    user?.username ||
    user?.email ||
    member?.name ||
    member?.email ||
    'Jugador'
  );
};

export function PartyManager({ isGM }) {
  const tokens = useMapStore(s => s.tokens);
  const campaignMembers = useUiStore(s => s.campaignMembers);

  const partyByOwner = useMemo(() => {
    const map = new Map();

    campaignMembers.forEach(member => {
      const ownerId = getId(member.userId) || getId(member);
      if (!ownerId) return;

      map.set(ownerId, {
        ownerId,
        member,
        tokens: [],
      });
    });

    Object.values(tokens ?? {}).forEach(token => {
      if (!token?.ownerId) return;

      const ownerId = getId(token.ownerId);

      if (!map.has(ownerId)) {
        map.set(ownerId, {
          ownerId,
          member: null,
          tokens: [],
        });
      }

      map.get(ownerId).tokens.push(token);
    });

    return [...map.values()]
      .map(group => ({
        ...group,
        tokens: group.tokens.sort((a, b) => {
          if (a.isPlayerToken && !b.isPlayerToken) return -1;
          if (!a.isPlayerToken && b.isPlayerToken) return 1;
          return String(a.name ?? '').localeCompare(String(b.name ?? ''));
        }),
      }))
      .sort((a, b) =>
        getUserDisplayName(a.member).localeCompare(getUserDisplayName(b.member))
      );
  }, [tokens, campaignMembers]);

  if (!isGM) return null;

  if (partyByOwner.length === 0) {
    return (
      <p className={styles.muted}>
        Todavía no hay jugadores ni tokens asignados a la party.
      </p>
    );
  }

  return (
    <div className={styles.partyList}>
      {partyByOwner.map(group => (
        <article key={group.ownerId} className={styles.partyCard}>
          <header className={styles.partyHeader}>
            <strong>{getUserDisplayName(group.member)}</strong>
            <span>{group.tokens.length} token(s)</span>
          </header>

          {group.tokens.length === 0 ? (
            <p className={styles.mutedSmall}>
              Sin tokens asignados.
            </p>
          ) : (
            <div className={styles.partyTokens}>
              {group.tokens.map(token => (
                <div key={token._id} className={styles.partyToken}>
                  <div className={styles.partyTokenIcon}>
                    {token.imageUrl ? (
                      <img src={token.imageUrl} alt={token.name} />
                    ) : (
                      <span>{token.isPlayerToken ? '🧙' : '👤'}</span>
                    )}
                  </div>

                  <div className={styles.partyTokenInfo}>
                    <strong>{token.name || 'Token sin nombre'}</strong>
                    <span>
                      {token.isPlayerToken
                        ? 'PC Principal'
                        : 'NPC asignado / aliado'}
                    </span>
                  </div>

                  <div className={styles.partyBadges}>
                    {token.isPlayerToken && (
                      <span className={styles.badge}>PC</span>
                    )}

                    {!token.isPlayerToken && (
                      <span className={styles.badge}>NPC</span>
                    )}

                    {(token.visionRadius ?? 0) > 0 && (
                      <span className={styles.badge}>Fog</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}