import {
  ArrowRight,
  AtSign,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import BrandLogo from './BrandLogo.jsx';
import { isSupabaseConfigured } from '../lib/supabaseClient.js';
import {
  getCurrentProfile,
  registerAdministrator,
  requestPasswordReset,
  signInAdministrator,
  signOutCurrentUser,
} from '../services/parkingService.js';

const initialForm = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  username: '',
  password: '',
  confirmPassword: '',
};

const modeLabels = {
  login: 'Iniciar sesión',
  register: 'Registro de Administrador',
  recovery: 'Recuperar contraseña',
};

const superAdminCredentials = {
  users: ['admin@parknow.com', 'superadmin'],
  password: 'Superadmin123',
};

function AuthPanel({ initialMode = 'login', onAuthSuccess, onClose, onSuperAdminLogin }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState(initialForm);
  const [message, setMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [mode]);

  function updateField(field, value) {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setMessage('');
  }

  async function handleSuperAdminAccess() {
    const enteredUser = form.email.trim().toLowerCase();

    if (!isSupabaseConfigured) {
      if (
        superAdminCredentials.users.includes(enteredUser) &&
        form.password === superAdminCredentials.password
      ) {
        setMessage('');
        onSuperAdminLogin?.({ profile: { role: 'superadministrador' } });
        return;
      }

      setMessage('Configura Supabase en .env para activar este flujo.');
      return;
    }

    try {
      await signInAdministrator(form.email, form.password);
      const profile = await getCurrentProfile();

      if (profile?.role === 'superadministrador') {
        setMessage('');
        onSuperAdminLogin?.({ profile });
        return;
      }

      await signOutCurrentUser();
      setMessage('Tu cuenta no tiene rol de superadministrador.');
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');

    if (mode !== 'recovery' && !isValidPassword(form.password)) {
      setMessage('La contraseña debe tener mínimo 8 caracteres y una mayúscula.');
      return;
    }

    if (mode === 'register' && form.password !== form.confirmPassword) {
      setMessage('La confirmación de contraseña no coincide.');
      return;
    }

    if (mode === 'register' && !/^[\+]?[0-9\s]{7,15}$/.test(form.phone)) {
      setMessage('El teléfono solo debe contener números y tener entre 7 y 15 dígitos.');
      return;
    }

    if (!isSupabaseConfigured) {
      if (mode === 'login') {
        setMessage('Sesión iniciada localmente.');
        onAdministratorLogin?.({ user: { email: form.email } });
        return;
      }

      setMessage('Configura Supabase en .env para activar este flujo.');
      return;
    }

    try {
      if (mode === 'login') {
        const authData = await signInAdministrator(form.email, form.password);
        const profile = await getCurrentProfile();
        setMessage('Sesion iniciada correctamente.');
        onAuthSuccess?.({ authData, profile });
      }

      if (mode === 'register') {
        const authData = await registerAdministrator(form);
        setMessage('Registro creado. Revisa el correo de confirmacion si Supabase lo solicita.');
        if (authData?.session) {
          const profile = await getCurrentProfile();
          onAuthSuccess?.({ authData, profile });
        }
      }

      if (mode === 'recovery') {
        await requestPasswordReset(form.email);
        setMessage('Enlace de recuperación enviado al correo registrado.');
      }
    } catch (error) {
      setMessage(error.message);
    }
  }

  return (
    <div className={`auth-shell auth-shell--${mode}`}>
      <header className="auth-topbar">
        <a className="topbar-brand" href="/" aria-label="ParkNow">
          <BrandLogo />
        </a>
        <button
          className="icon-button close-button"
          type="button"
          aria-label="Cerrar"
          onClick={onClose ?? (() => changeMode('login'))}
        >
          <X size={28} aria-hidden="true" />
        </button>
      </header>

      <main className={`auth-main auth-main--${mode}`} aria-label="Autenticación ParkNow">
        {mode === 'login' && <BrandShowcase />}

        <section className={`auth-card auth-card--${mode}`} aria-labelledby="auth-title">
          {mode === 'login' && (
            <LoginForm
              form={form}
              message={message}
              showPassword={showPassword}
              onFieldChange={updateField}
              onModeChange={changeMode}
              onSuperAdminAccess={handleSuperAdminAccess}
              onSubmit={handleSubmit}
              onTogglePassword={() => setShowPassword((current) => !current)}
            />
          )}

          {mode === 'register' && (
            <RegisterForm
              form={form}
              message={message}
              showConfirmPassword={showConfirmPassword}
              showPassword={showPassword}
              onFieldChange={updateField}
              onModeChange={changeMode}
              onSubmit={handleSubmit}
              onToggleConfirmPassword={() => setShowConfirmPassword((current) => !current)}
              onTogglePassword={() => setShowPassword((current) => !current)}
            />
          )}

          {mode === 'recovery' && (
            <RecoveryForm
              form={form}
              message={message}
              onFieldChange={updateField}
              onModeChange={changeMode}
              onSubmit={handleSubmit}
            />
          )}
        </section>
      </main>

      <AuthFooter />
    </div>
  );
}

function LoginForm({
  form,
  message,
  showPassword,
  onFieldChange,
  onModeChange,
  onSubmit,
  onSuperAdminAccess,
  onTogglePassword,
}) {
  return (
    <>
      <div className="auth-title-block">
        <h1 id="auth-title">{modeLabels.login}</h1>
        <p>Ingresa tus credenciales para continuar</p>
      </div>

      <form className="auth-form auth-form--login" onSubmit={onSubmit}>
        <FieldShell label="Usuario o Correo" htmlFor="login-email">
          <span className="input-control">
            <UserRound size={18} aria-hidden="true" />
            <input
              id="login-email"
              type="email"
              value={form.email}
              onChange={(event) => onFieldChange('email', event.target.value)}
              placeholder="nombre@ejemplo.com"
              required
            />
          </span>
        </FieldShell>

        <FieldShell label="Contraseña" htmlFor="login-password">
          <span className="input-control">
            <LockKeyhole size={18} aria-hidden="true" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              minLength="8"
              value={form.password}
              onChange={(event) => onFieldChange('password', event.target.value)}
              placeholder="********"
              required
            />
            <button
              className="field-icon-button"
              type="button"
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              onClick={onTogglePassword}
            >
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          </span>
        </FieldShell>

        <button className="text-action forgot-action" type="button" onClick={() => onModeChange('recovery')}>
          ¿Olvidaste tu contraseña?
        </button>

        <button className="primary-action" type="submit">
          Ingresar
          <ArrowRight size={18} aria-hidden="true" />
        </button>

        <button className="superadmin-login-link" type="button" onClick={onSuperAdminAccess}>
          Ingresar como Superadmin
        </button>
      </form>

      <p className="mode-switch">
        ¿No tienes cuenta?
        <button type="button" onClick={() => onModeChange('register')}>
          Regístrate
        </button>
      </p>

      <SecurityBlock compact />
      {message && <p className="form-message">{message}</p>}
    </>
  );
}

function RegisterForm({
  form,
  message,
  showConfirmPassword,
  showPassword,
  onFieldChange,
  onModeChange,
  onSubmit,
  onToggleConfirmPassword,
  onTogglePassword,
}) {
  return (
    <>
      <div className="register-brand">
        <BrandLogo compact />
      </div>

      <div className="auth-title-block auth-title-block--register">
        <h1 id="auth-title">{modeLabels.register}</h1>
        <p>Crea una cuenta para gestionar tus espacios de estacionamiento.</p>
      </div>

      <form className="auth-form auth-form--register" onSubmit={onSubmit}>
        <FormSection icon={<UserRound size={18} aria-hidden="true" />} title="Datos Personales">
          <div className="register-grid">
            <FieldShell label="Nombre" htmlFor="first-name">
              <span className="input-control">
                <UserRound size={17} aria-hidden="true" />
                <input
                  id="first-name"
                  type="text"
                  value={form.firstName}
                  onChange={(event) => onFieldChange('firstName', event.target.value)}
                  placeholder="Ej: Juan"
                  required
                />
              </span>
            </FieldShell>

            <FieldShell label="Apellidos" htmlFor="last-name">
              <span className="input-control">
                <UserRound size={17} aria-hidden="true" />
                <input
                  id="last-name"
                  type="text"
                  value={form.lastName}
                  onChange={(event) => onFieldChange('lastName', event.target.value)}
                  placeholder="Ej: Perez Garcia"
                  required
                />
              </span>
            </FieldShell>

            <FieldShell label="Correo Electrónico" htmlFor="register-email">
              <span className="input-control">
                <Mail size={17} aria-hidden="true" />
                <input
                  id="register-email"
                  type="email"
                  value={form.email}
                  onChange={(event) => onFieldChange('email', event.target.value)}
                  placeholder="juan.perez@empresa.com"
                  required
                />
              </span>
            </FieldShell>

            <FieldShell label="Teléfono" htmlFor="phone">
              <span className="input-control">
                <Phone size={17} aria-hidden="true" />
                <input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={(event) => {
                    const onlyNumbers = event.target.value.replace(/[^0-9+\s]/g, '');
                    onFieldChange('phone', onlyNumbers);
                  }}
                  placeholder="+57 300 000 0000"
                  pattern="[\+]?[0-9\s]{7,15}"
                  maxLength={15}
                  required
                />
              </span>
            </FieldShell>
          </div>
        </FormSection>

        <FormSection icon={<LockKeyhole size={18} aria-hidden="true" />} title="Datos de Acceso">
          <div className="register-grid">
            <FieldShell className="wide-field" label="Usuario" htmlFor="username">
              <span className="input-control">
                <AtSign size={17} aria-hidden="true" />
                <input
                  id="username"
                  type="text"
                  value={form.username}
                  onChange={(event) => onFieldChange('username', event.target.value)}
                  placeholder="juanperez_admin"
                  required
                />
              </span>
            </FieldShell>

            <FieldShell label="Contraseña" htmlFor="register-password">
              <span className="input-control">
                <KeyRound size={17} aria-hidden="true" />
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  minLength="8"
                  value={form.password}
                  onChange={(event) => onFieldChange('password', event.target.value)}
                  placeholder="********"
                  required
                />
                <button
                  className="field-icon-button"
                  type="button"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  onClick={onTogglePassword}
                >
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </span>
              <span className="password-rule">Requisito: min. 8 caracteres, 1 mayúscula</span>
            </FieldShell>

            <FieldShell label="Confirmar Contraseña" htmlFor="confirm-password">
              <span className="input-control">
                <ShieldCheck size={17} aria-hidden="true" />
                <input
                  id="confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  minLength="8"
                  value={form.confirmPassword}
                  onChange={(event) => onFieldChange('confirmPassword', event.target.value)}
                  placeholder="********"
                  required
                />
                <button
                  className="field-icon-button"
                  type="button"
                  aria-label={showConfirmPassword ? 'Ocultar confirmación' : 'Mostrar confirmación'}
                  onClick={onToggleConfirmPassword}
                >
                  {showConfirmPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </span>
              <span className="password-rule password-rule--spacer" aria-hidden="true">Requisito</span>
            </FieldShell>
          </div>
        </FormSection>

        <SecurityBlock />

        <button className="primary-action" type="submit">
          Registrarse
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </form>

      <p className="mode-switch mode-switch--small">
        Ya tienes una cuenta?
        <button type="button" onClick={() => onModeChange('login')}>
          Inicia sesión aquí
        </button>
      </p>

      {message && <p className="form-message">{message}</p>}
    </>
  );
}

function RecoveryForm({ form, message, onFieldChange, onModeChange, onSubmit }) {
  return (
    <>
      <div className="register-brand recovery-brand">
        <BrandLogo compact />
      </div>

      <div className="auth-title-block">
        <h1 id="auth-title">{modeLabels.recovery}</h1>
        <p>Te enviaremos un enlace al correo registrado.</p>
      </div>

      <form className="auth-form auth-form--login" onSubmit={onSubmit}>
        <FieldShell label="Correo electrónico" htmlFor="recovery-email">
          <span className="input-control">
            <Mail size={18} aria-hidden="true" />
            <input
              id="recovery-email"
              type="email"
              value={form.email}
              onChange={(event) => onFieldChange('email', event.target.value)}
              placeholder="nombre@ejemplo.com"
              required
            />
          </span>
        </FieldShell>

        <button className="primary-action" type="submit">
          Enviar enlace
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </form>

      <p className="mode-switch">
        Recordaste tus datos?
        <button type="button" onClick={() => onModeChange('login')}>
          Inicia sesión
        </button>
      </p>

      {message && <p className="form-message">{message}</p>}
    </>
  );
}

function FieldShell({ children, className = '', htmlFor, label }) {
  return (
    <label className={`field-shell ${className}`} htmlFor={htmlFor}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function FormSection({ children, icon, title }) {
  return (
    <fieldset className="form-section">
      <legend>
        <span>{icon}</span>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function SecurityBlock({ compact = false }) {
  if (compact) {
    return (
      <div className="security-block security-block--compact">
        <span className="security-heading">
          <ShieldCheck size={15} aria-hidden="true" />
          <strong>Conexión segura SSL</strong>
        </span>
        <small>Tus datos están protegidos bajo nuestra política de Privacidad y estándares internacionales de protección de datos.</small>
      </div>
    );
  }

  return (
    <div className="security-block">
      <ShieldCheck size={18} aria-hidden="true" />
      <span>Tu contraseña será almacenada de forma cifrada mediante protocolos de seguridad avanzados.</span>
    </div>
  );
}

function BrandShowcase() {
  return (
    <section className="brand-showcase" aria-label="Identidad ParkNow">
      <BrandLogo full />
    </section>
  );
}

function AuthFooter() {
  return (
    <footer className="auth-footer">
      <BrandLogo compact />
      <p>2026 ParkNow. Todos los derechos reservados</p>
      <p>Diseño y desarrollo: RosaMaria Muñoz, Damarys Revelo, Erika Pinchao, Jonathan Ordoñez, Nikolas Mutis</p>
      <p>Contáctanos: 3147799126</p>
    </footer>
  );
}

function isValidPassword(password) {
  return password.length >= 8 && /[A-Z]/.test(password);
}

export default AuthPanel;
