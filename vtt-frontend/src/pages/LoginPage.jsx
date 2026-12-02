// ── src/pages/LoginPage.jsx ────────────────────────────────────
import { useState }        from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore }    from '@/store/auth.store';
import { Button }          from '@/components/ui/Button';
import { Input }           from '@/components/ui/Input';
import styles              from './AuthPage.module.css';

export default function LoginPage() {
  const navigate  = useNavigate();
  const { login, isLoading, error, clearError } = useAuthStore();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});

  const validate = () => {
    const e = {};
    if (!form.email)    e.email    = 'El email es obligatorio';
    if (!form.password) e.password = 'La contraseña es obligatoria';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearError();
    if (!validate()) return;
    try {
      await login(form.email, form.password);
      navigate('/dashboard');
    } catch { /* noop */ }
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
          <p className={styles.subtitle}>Iniciá sesión para continuar</p>
        </div>

        {error && (
          <div className={styles.serverError}>{error}</div>
        )}

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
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
            autoComplete="current-password"
          />
          <Button type="submit" fullWidth isLoading={isLoading}>
            Ingresar
          </Button>
        </form>

        <p className={styles.footer}>
          ¿No tenés cuenta?{' '}
          <Link to="/register">Registrate</Link>
        </p>
      </div>
    </div>
  );
}
