// ── src/pages/CampaignPage.jsx ─────────────────────────────────
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

import { campaignApi }      from '@/api/campaign.api';
import { useAuthStore }     from '@/store/auth.store';
import { useCampaignStore } from '@/store/campaign.store';
import { useUiStore }       from '@/store/ui.store';

import { Avatar }         from '@/components/ui/Avatar';
import { Button }         from '@/components/ui/Button';
import { ToastContainer } from '@/components/ui/Toast';

import styles from './CampaignPage.module.css';

const SYSTEM_LABELS = {
  dnd5e: 'D&D 5e',
  pf2e: 'Pathfinder 2e',
  coc: 'Call of Cthulhu',
  custom: 'Sistema propio',
};

export default function CampaignPage() {
  const { campaignId } = useParams();
  const navigate = useNavigate();

  const { user } = useAuthStore();
  const { setActive } = useCampaignStore();
  const { addToast } = useUiStore();

  const [campaign, setCampaign] = useState(null);
  const [maps, setMaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newInviteCode, setNewInviteCode] = useState('');

  const isGM = campaign?.members?.some(
    (m) =>
      String(m.userId?._id ?? m.userId) === String(user?._id ?? user?.id) &&
      ['owner', 'gm'].includes(m.role)
  );

  // ── Cargar datos ─────────────────────────────────────────────
useEffect(() => {
  let cancelled = false;

  const load = async () => {
    setLoading(true);

    try {
      const [campRes, mapsRes] = await Promise.all([
        campaignApi.getOne(campaignId),
        campaignApi.listMaps(campaignId),
      ]);

      if (cancelled) return;

      setCampaign(campRes.data.campaign);
      setMaps(mapsRes.data.maps);
      setActive(campRes.data.campaign);
    } catch (err) {
      console.error('[CampaignPage] Load error', {
        status: err?.response?.status,
        data: err?.response?.data,
        url: err?.config?.url,
        message: err?.message,
      });

      if (cancelled) return;

      addToast('No se pudo cargar la campaña', 'error');
      navigate('/dashboard');
    } finally {
      if (!cancelled) {
        setLoading(false);
      }
    }
  };

  load();

  return () => {
    cancelled = true;
  };
}, [campaignId, setActive, addToast, navigate]);

  // ── Regenerar código ─────────────────────────────────────────
  const handleRegenInvite = async () => {
    try {
      const { data } = await campaignApi.regenerateInvite(campaignId);

      setNewInviteCode(data.inviteCode);
      setCampaign((current) => ({
        ...current,
        inviteCode: data.inviteCode,
      }));

      addToast('Código regenerado', 'success');
    } catch {
      addToast('Error al regenerar el código', 'error');
    }
  };

  // ── Entrar a la mesa ─────────────────────────────────────────
  const handleEnterTable = () => {
    navigate(`/campaign/${campaignId}/table`);
  };

  if (loading || !campaign) {
    return (
      <div className={styles.loading}>
        <div className={styles.loadingSpinner} />
        <p>Cargando campaña…</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Button
          variant="ghost"
          size="lg"
          onClick={() => navigate('/dashboard')}
        >
          ← Volver
        </Button>

        <div className={styles.headerInfo}>
          <span className={styles.system}>
            {SYSTEM_LABELS[campaign?.system] ?? campaign?.system}
          </span>

          <h1 className={styles.title}>{campaign?.name}</h1>

          {campaign?.description && (
            <p className={styles.description}>{campaign.description}</p>
          )}
        </div>

        <Button onClick={handleEnterTable} size="lg">
          ⚔ Entrar a la mesa
        </Button>
      </header>

      <div className={styles.content}>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Jugadores</h2>

          <div className={styles.memberList}>
            {campaign?.members?.map((m) => {
              const uid = m.userId?._id ?? m.userId;
              const uname = m.username ?? uid;

              return (
                <div key={uid} className={styles.member}>
                  <Avatar name={uname} size="md" />

                  <div className={styles.memberInfo}>
                    <span className={styles.memberName}>{uname}</span>

                    <span className={styles.memberRole}>
                      {m.role === 'owner'
                        ? '👑 GM'
                        : m.role === 'gm'
                          ? '🎲 GM'
                          : '🗡 Jugador'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Mapas</h2>

            {isGM && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => navigate(`/campaign/${campaignId}/table`)}
              >
                🗺 Crear mapa
              </Button>
            )}
          </div>

          {maps.length === 0 ? (
            <p className={styles.empty}>
              {isGM
                ? 'Creá el primer mapa desde la mesa de juego.'
                : 'El GM no ha creado mapas aún.'}
            </p>
          ) : (
            <div className={styles.mapList}>
              {maps.map((m) => (
                <div key={m._id} className={styles.mapCard}>
                  {m.imageUrl && (
                    <img
                      src={m.imageUrl}
                      alt={m.name}
                      className={styles.mapThumb}
                    />
                  )}

                  <div className={styles.mapInfo}>
                    <span className={styles.mapName}>{m.name}</span>
                    <span className={styles.mapSize}>
                      {m.cols}×{m.rows} celdas
                    </span>
                  </div>

                  {m.isActive && (
                    <span className={styles.mapActive}>● Activo</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {isGM && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Invitar jugadores</h2>

            <div className={styles.inviteBox}>
              <div className={styles.inviteCode}>
                {newInviteCode || campaign?.inviteCode}
              </div>

              <div className={styles.inviteActions}>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      newInviteCode || campaign?.inviteCode
                    );
                    addToast('Código copiado', 'success');
                  }}
                >
                  Copiar
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRegenInvite}
                >
                  Regenerar
                </Button>
              </div>
            </div>

            <p className={styles.inviteHint}>
              Compartí este código con tus jugadores para que se unan a la campaña.
            </p>
          </section>
        )}

        {campaign?.sessions?.length > 0 && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Sesiones jugadas</h2>

            <div className={styles.sessionList}>
              {[...campaign.sessions].reverse().map((s, i) => (
                <div key={i} className={styles.session}>
                  <span className={styles.sessionDate}>
                    {new Date(s.date).toLocaleDateString('es-AR')}
                  </span>

                  <span className={styles.sessionSummary}>
                    {s.summary || 'Sin resumen'}
                  </span>

                  {s.xpAwarded > 0 && (
                    <span className={styles.sessionXp}>+{s.xpAwarded} XP</span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <ToastContainer />
    </div>
  );
}