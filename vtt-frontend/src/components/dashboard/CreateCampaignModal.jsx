import { useState }         from 'react';
import { useCampaignStore } from '@/store/campaign.store';
import { useUiStore }       from '@/store/ui.store';
import { Modal }            from '@/components/ui/Modal';
import { Input }            from '@/components/ui/Input';
import { Button }           from '@/components/ui/Button';
import styles               from './CampaignModal.module.css';

const SYSTEMS = [
  { value: 'dnd5e',  label: 'D&D 5e' },
  { value: 'pf2e',   label: 'Pathfinder 2e' },
  { value: 'coc',    label: 'Call of Cthulhu' },
  { value: 'custom', label: 'Sistema propio' },
];

export function CreateCampaignModal({ isOpen, onClose }) {
  const { createCampaign } = useCampaignStore();
  const { addToast }       = useUiStore();
  const [form, setForm]    = useState({ name: '', description: '', system: 'dnd5e' });
  const [loading, setLoading] = useState(false);
  const [error, setError]  = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { setError('El nombre es obligatorio'); return; }
    setLoading(true);
    try {
      await createCampaign(form);
      addToast('Campaña creada', 'success');
      onClose();
      setForm({ name: '', description: '', system: 'dnd5e' });
    } catch (err) {
      setError(err.response?.data?.error ?? 'Error al crear la campaña');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Nueva campaña">
      <form onSubmit={handleSubmit} className={styles.form}>
        <Input
          label="Nombre"
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          placeholder="La Mina de Moria"
          error={error}
        />
        <div className={styles.field}>
          <label className={styles.label}>Sistema de juego</label>
          <select
            className={styles.select}
            value={form.system}
            onChange={e => setForm(f => ({ ...f, system: e.target.value }))}
          >
            {SYSTEMS.map(s => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
        <div className={styles.field}>
          <label className={styles.label}>Descripción (opcional)</label>
          <textarea
            className={styles.textarea}
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            placeholder="Una breve descripción de la campaña…"
            rows={3}
          />
        </div>
        <div className={styles.actions}>
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" isLoading={loading}>Crear campaña</Button>
        </div>
      </form>
    </Modal>
  );
}
