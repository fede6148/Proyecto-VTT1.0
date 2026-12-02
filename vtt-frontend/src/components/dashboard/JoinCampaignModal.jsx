import { useState }         from 'react';
import { useCampaignStore } from '@/store/campaign.store';
import { useUiStore }       from '@/store/ui.store';
import { Modal }            from '@/components/ui/Modal';
import { Input }            from '@/components/ui/Input';
import { Button }           from '@/components/ui/Button';
import styles               from './CampaignModal.module.css';

export function JoinCampaignModal({ isOpen, onClose }) {
  const { joinCampaign } = useCampaignStore();
  const { addToast }     = useUiStore();
  const [code, setCode]  = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (code.trim().length !== 6) { setError('El código tiene 6 caracteres'); return; }
    setLoading(true);
    try {
      const campaign = await joinCampaign(code.trim().toUpperCase());
      addToast(`Te uniste a "${campaign.name}"`, 'success');
      onClose();
      setCode('');
    } catch (err) {
      setError(err.response?.data?.error ?? 'Código inválido');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Unirse a campaña">
      <form onSubmit={handleSubmit} className={styles.form}>
        <Input
          label="Código de invitación"
          value={code}
          onChange={e => { setCode(e.target.value.toUpperCase()); setError(''); }}
          placeholder="A3F9B2"
          maxLength={6}
          error={error}
          hint="Pedíselo al Game Master de la campaña"
        />
        <div className={styles.actions}>
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" isLoading={loading}>Unirse</Button>
        </div>
      </form>
    </Modal>
  );
}
