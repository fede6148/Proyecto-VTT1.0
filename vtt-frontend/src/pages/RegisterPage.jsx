

// ── src/pages/RegisterPage.jsx ─────────────────────────────────
import { useState }          from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore }      from '@/store/auth.store';
import { Button }            from '@/components/ui/Button';
import { Input }             from '@/components/ui/Input';
import styles                from './AuthPage.module.css';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register, isLoading, error, clearError } = useAuthStore();

  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});

  const validate = () => {
    const e = {};
    if (!form.username || form.username.length < 3)
      e.username = 'Mínimo 3 caracteres';
    if (!/^[a-zA-Z0-9_-]+$/.test(form.username))
      e.username = 'Solo letras, números, _ y -';
    if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = 'Email inválido';
    if (!form.password || form.password.length < 8)
      e.password = 'Mínimo 8 caracteres';
    if (form.password !== form.confirm)
      e.confirm = 'Las contraseñas no coinciden';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    if (!validate()) return;
    try {
      await register(form.username, form.email, form.password);
      navigate('/dashboard');
    } catch (err) {
      setErrors(err.response?.data?.message || 'Error inesperado');
    }
  };

  const handleChange = (field) => (e) => {
    setForm(f => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors(er => ({ ...er, [field]: '' }));
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.title}>Mesa Virtual</h1>
          <p className={styles.subtitle}>Creá tu cuenta</p>
        </div>

        {error && (
          <div className={styles.serverError}>{error}</div>
        )}

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          <Input
            label="Nombre de usuario"
            value={form.username}
            onChange={handleChange('username')}
            error={errors.username}
            placeholder="aragorn"
            autoComplete="username"
          />
          <Input
            label="Email"
            type="email"
            value={form.email}
            onChange={handleChange('email')}
            error={errors.email}
            placeholder="tu@email.com"
            autoComplete="email"
          />
          <Input
            label="Contraseña"
            type="password"
            value={form.password}
            onChange={handleChange('password')}
            error={errors.password}
            placeholder="••••••••"
            autoComplete="new-password"
          />
          <Input
            label="Confirmar contraseña"
            type="password"
            value={form.confirm}
            onChange={handleChange('confirm')}
            error={errors.confirm}
            placeholder="••••••••"
            autoComplete="new-password"
          />
          <Button type="submit" fullWidth isLoading={isLoading}>
            Crear cuenta
          </Button>
        </form>

        <p className={styles.footer}>
          ¿Ya tenés cuenta?{' '}
          <Link to="/login">Iniciá sesión</Link>
        </p>
      </div>
    </div>
  );
}


// ── src/pages/AuthPage.module.css ─────────────────────────────
/*
.page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-void);
  background-image:
    radial-gradient(ellipse at 20% 50%, rgba(90,58,138,0.15) 0%, transparent 60%),
    radial-gradient(ellipse at 80% 20%, rgba(200,150,60,0.08) 0%, transparent 50%);
  padding: var(--space-4);
}

.card {
  width: 100%;
  max-width: 420px;
  background: var(--bg-surface);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-xl);
  padding: var(--space-8);
  box-shadow: var(--shadow-lg);
}

.header { text-align: center; margin-bottom: var(--space-8); }

.title {
  font-family: var(--font-display);
  font-size: var(--text-3xl);
  color: var(--gold-default);
  margin-bottom: var(--space-2);
  letter-spacing: 0.05em;
}

.subtitle {
  color: var(--text-muted);
  font-size: var(--text-sm);
}

.form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.serverError {
  background: rgba(248,113,113,0.1);
  border: 1px solid var(--color-danger);
  border-radius: var(--radius-md);
  color: var(--color-danger);
  font-size: var(--text-sm);
  padding: var(--space-3) var(--space-4);
  margin-bottom: var(--space-4);
}

.footer {
  text-align: center;
  margin-top: var(--space-6);
  font-size: var(--text-sm);
  color: var(--text-muted);
}
*/