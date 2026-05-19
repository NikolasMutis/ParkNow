import { KeyRound, LogIn, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { isSupabaseConfigured } from '../lib/supabaseClient.js';
import { registerAdministrator, requestPasswordReset, signInAdministrator } from '../services/parkingService.js';

const initialForm = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  username: '',
  password: '',
};

function AuthPanel() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState(initialForm);
  const [message, setMessage] = useState('');

  const titleByMode = {
    login: 'Inicio de sesion',
    register: 'Registro de administrador',
    recovery: 'Recuperacion de contrasena',
  };

  function updateField(field, value) {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');

    if (!isSupabaseConfigured) {
      setMessage('Configura Supabase en .env para activar este flujo.');
      return;
    }

    if (mode !== 'recovery' && !isValidPassword(form.password)) {
      setMessage('La contrasena debe tener minimo 8 caracteres y una mayuscula.');
      return;
    }

    try {
      if (mode === 'login') {
        await signInAdministrator(form.email, form.password);
        setMessage('Sesion iniciada correctamente.');
      }

      if (mode === 'register') {
        await registerAdministrator(form);
        setMessage('Registro creado. Revisa el correo de confirmacion si Supabase lo solicita.');
      }

      if (mode === 'recovery') {
        await requestPasswordReset(form.email);
        setMessage('Enlace de recuperacion enviado al correo registrado.');
      }
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <section className="tool-panel auth-panel" aria-labelledby="auth-title">
      <div className="panel-heading">
        <span className="panel-icon">
          <ShieldCheck size={22} aria-hidden="true" />
        </span>
        <div>
          <h2 id="auth-title">{titleByMode[mode]}</h2>
        </div>
      </div>

      <div className="segmented-control" role="tablist" aria-label="Opciones de autenticacion">
        <button className={mode === 'login' ? 'active' : ''} type="button" onClick={() => setMode('login')}>
          <LogIn size={16} aria-hidden="true" />
          Entrar
        </button>
        <button className={mode === 'register' ? 'active' : ''} type="button" onClick={() => setMode('register')}>
          <UserPlus size={16} aria-hidden="true" />
          Registro
        </button>
        <button className={mode === 'recovery' ? 'active' : ''} type="button" onClick={() => setMode('recovery')}>
          <KeyRound size={16} aria-hidden="true" />
          Recuperar
        </button>
      </div>

      <form className="form-grid" onSubmit={handleSubmit}>
        {mode === 'register' && (
          <>
            <label>
              Nombre
              <input
                type="text"
                value={form.firstName}
                onChange={(event) => updateField('firstName', event.target.value)}
                required
              />
            </label>
            <label>
              Apellidos
              <input
                type="text"
                value={form.lastName}
                onChange={(event) => updateField('lastName', event.target.value)}
                required
              />
            </label>
            <label>
              Telefono
              <input
                type="tel"
                value={form.phone}
                onChange={(event) => updateField('phone', event.target.value)}
                required
              />
            </label>
            <label>
              Usuario
              <input
                type="text"
                value={form.username}
                onChange={(event) => updateField('username', event.target.value)}
                required
              />
            </label>
          </>
        )}

        <label className="wide">
          Correo electronico
          <span className="input-with-icon">
            <Mail size={18} aria-hidden="true" />
            <input
              type="email"
              value={form.email}
              onChange={(event) => updateField('email', event.target.value)}
              required
            />
          </span>
        </label>

        {mode !== 'recovery' && (
          <label className="wide">
            Contrasena
            <span className="input-with-icon">
              <KeyRound size={18} aria-hidden="true" />
              <input
                type="password"
                minLength="8"
                value={form.password}
                onChange={(event) => updateField('password', event.target.value)}
                required
              />
            </span>
          </label>
        )}

        <button className="primary-action wide" type="submit">
          {mode === 'login' && <LogIn size={18} aria-hidden="true" />}
          {mode === 'register' && <UserPlus size={18} aria-hidden="true" />}
          {mode === 'recovery' && <KeyRound size={18} aria-hidden="true" />}
          {titleByMode[mode]}
        </button>
      </form>

      {message && <p className="form-message">{message}</p>}
    </section>
  );
}

function isValidPassword(password) {
  return password.length >= 8 && /[A-Z]/.test(password);
}

export default AuthPanel;
