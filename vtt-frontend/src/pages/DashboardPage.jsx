// ── src/pages/DashboardPage.jsx ────────────────────────────────
import { useEffect }  from 'react';
import { useNavigate }          from 'react-router-dom';
import { useCampaignStore }     from '@/store/campaign.store';
import { useAuthStore }         from '@/store/auth.store';
import { useUiStore }           from '@/store/ui.store';
import { CampaignCard }         from '@/components/dashboard/CampaignCard';
import { CreateCampaignModal }  from '@/components/dashboard/CreateCampaignModal';
import { JoinCampaignModal }    from '@/components/dashboard/JoinCampaignModal';
import { Avatar }               from '@/components/ui/Avatar';
import { Button }               from '@/components/ui/Button';
import { ToastContainer }       from '@/components/ui/Toast';
import styles                   from './DashboardPage.module.css';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, logout }           = useAuthStore();
  const { campaigns, loadCampaigns, isLoading, error } = useCampaignStore();
  const { openModal, modal, closeModal } = useUiStore();

  useEffect(() => { loadCampaigns(); }, [loadCampaigns]);

  const handleEnter = (campaign) => {
    console.log('CLICK CAMPAIGN:', campaign);
    navigate(`/campaign/${campaign._id}`);
  };

  return (
    <div className={styles.page}>
      {/* ── Header ── */}
      <header className={styles.header}>
        <div className={styles.brand}>
          <h1 className={styles.logo}>⚔ VTT</h1>
        </div>
        <div className={styles.userArea}>
          <Avatar name={user?.username} src={user?.avatarUrl} size="sm" />
          <span className={styles.username}>{user?.username}</span>
          <Button variant="ghost" size="sm" onClick={logout}>
            Salir
          </Button>
        </div>
      </header>

      {/* ── Main ── */}
      <main className={styles.main}>
        <div className={styles.titleRow}>
          <h2 className={styles.sectionTitle}>Mis Campañas</h2>
          <div className={styles.actions}>
            <Button variant="secondary" size="sm"
              onClick={() => openModal('join')}>
              Unirse
            </Button>
            <Button size="sm"
              onClick={() => openModal('create')}>
              + Nueva campaña
            </Button>
          </div>
        </div>
        
        {error && (
          <div className={styles.error}>
            {error}
          </div>
        )}

        {isLoading ? (
          <div className={styles.grid}>
            {[1,2,3].map(i => (
              <div key={i} className={`${styles.cardSkeleton} skeleton`} />
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>No tenés campañas aún</p>
            <p className={styles.emptyHint}>
              Creá una nueva campaña o uníte a una existente con un código de invitación.
            </p>
            <div className={styles.emptyActions}>
              <Button onClick={() => openModal('create')}>Crear campaña</Button>
              <Button variant="secondary" onClick={() => openModal('join')}>
                Unirse con código
              </Button>
            </div>
          </div>
        ) : (
          <div className={styles.grid}>
            {campaigns.map(c => (
              <CampaignCard
                key={c._id}
                campaign={c}
                currentUserId={user?._id ?? user?.id}
                onEnter={() => handleEnter(c)}
              />
            ))}
          </div>
        )}
      </main>

      {/* ── Modales ── */}
      <CreateCampaignModal
        isOpen={modal?.type === 'create'}
        onClose={closeModal}
      />
      <JoinCampaignModal
        isOpen={modal?.type === 'join'}
        onClose={closeModal}
      />

      <ToastContainer />
    </div>
  );
}
