
// ── src/components/dashboard/CampaignCard.jsx ─────────────────
import { Button }      from '@/components/ui/Button';
import styles          from './CampaignCard.module.css';

const SYSTEM_LABELS = {
  dnd5e:  'D&D 5e',
  pf2e:   'Pathfinder 2e',
  coc:    'Call of Cthulhu',
  custom: 'Sistema propio',
};

export function CampaignCard({ campaign, currentUserId, onEnter }) {
  const isOwner = campaign.members?.find(
    m => (m.userId?._id ?? m.userId) === currentUserId && m.role === 'owner'
  );
  const memberCount = campaign.members?.length ?? 0;

  return (
    <div className={styles.card}>
      {campaign.coverUrl && (
        <div className={styles.cover}>
          <img src={campaign.coverUrl} alt={campaign.name} />
          <div className={styles.coverOverlay} />
        </div>
      )}
      <div className={styles.body}>
        <div className={styles.meta}>
          <span className={styles.system}>
            {SYSTEM_LABELS[campaign.system] ?? campaign.system}
          </span>
          {isOwner && <span className={styles.badge}>GM</span>}
        </div>
        <h3 className={styles.name}>{campaign.name}</h3>
        {campaign.description && (
          <p className={styles.description}>{campaign.description}</p>
        )}
        <div className={styles.footer}>
          <span className={styles.members}>
            👥 {memberCount} jugador{memberCount !== 1 ? 'es' : ''}
          </span>
          <Button size="sm" onClick={onEnter}>
            Entrar
          </Button>
        </div>
      </div>
    </div>
  );
}
