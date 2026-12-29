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
  checkAdministratorRegistrationAvailability,
  getCurrentProfile,
  registerAdministrator,
  requestPasswordReset,
  signInAdministrator,
  signOutCurrentUser,
} from '../services/parkingService.js';
import {
  adminRegistrationFieldNames,
  adminRegistrationLimits,
  clearRegistrationAttempts,
  formatLockMessage,
  getRegistrationAttemptLock,
  recordFailedRegistrationAttempt,
  sanitizeRegistrationField,
  sanitizeRegistrationForm,
  validateAdminRegistration,
} from '../utils/adminRegistrationValidation.js';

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
  password: import.meta.env.VITE_DEMO_SUPERADMIN_PASSWORD?.trim() || '',
};

function AuthPanel({ initialMode = 'login', onAuthSuccess, onClose, onSuperAdminLogin }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState(initialForm);
  const [message, setMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldTouched, setFieldTouched] = useState({});
  const [availability, setAvailability] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [mode]);

  useEffect(() => {
    if (mode !== 'register' || !isSupabaseConfigured) return undefined;

    const localValidation = validateAdminRegistration(form, {});
    const shouldCheckEmail = Boolean(form.email && !localValidation.errors.email);
    const shouldCheckUsername = Boolean(form.username && !localValidation.errors.username);

    if (!shouldCheckEmail && !shouldCheckUsername) {
      setAvailability({});
      return undefined;
    }

    const timerId = window.setTimeout(async () => {
      const nextAvailability = await checkAdministratorRegistrationAvailability(
        shouldCheckEmail ? form.email : '',
        shouldCheckUsername ? form.username : '',
      );

      setAvailability((current) => ({
        ...current,
        ...(shouldCheckEmail ? { email: nextAvailability.email } : {}),
        ...(shouldCheckUsername ? { username: nextAvailability.username } : {}),
      }));
    }, 450);

    return () => window.clearTimeout(timerId);
  }, [form.email, form.username, mode]);

  function updateField(field, value) {
    setForm((currentForm) => ({
      ...currentForm,
      [field]: mode === 'register' ? sanitizeRegistrationField(field, value, currentForm) : value,
    }));

    if (mode === 'register') {
      setFieldTouched((current) => ({ ...current, [field]: true }));
      if (field === 'email' || field === 'username') {
        setAvailability((current) => ({ ...current, [field]: undefined }));
      }
    }
  }

  function touchField(field) {
    setFieldTouched((current) => ({ ...current, [field]: true }));

    if (mode === 'register') {
      setForm((currentForm) => ({
        ...currentForm,
        ...sanitizeRegistrationForm(currentForm),
      }));
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setMessage('');
    setFieldTouched({});
    setAvailability({});
    setIsSubmitting(false);
  }

  async function handleSuperAdminAccess() {
    const enteredUser = form.email.trim().toLowerCase();

    if (!isSupabaseConfigured) {
      if (
        superAdminCredentials.password &&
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

  async function handleSecureSubmit(event) {
    event.preventDefault();
    setMessage('');
    if (isSubmitting) return;

    if (mode !== 'register' && mode !== 'recovery' && !isValidPassword(form.password)) {
      setMessage('La contraseÃ±a debe tener mÃ­nimo 8 caracteres y una mayÃºscula.');
      return;
    }

    if (mode === 'register') {
      const lock = getRegistrationAttemptLock();
      if (lock.locked) {
        setMessage(formatLockMessage(lock.remainingSeconds));
        return;
      }

      const latestAvailability = isSupabaseConfigured
        ? await checkAdministratorRegistrationAvailability(form.email, form.username)
        : availability;
      const validation = validateAdminRegistration(form, latestAvailability);

      setAvailability(latestAvailability);
      setFieldTouched(
        adminRegistrationFieldNames.reduce((fields, field) => ({ ...fields, [field]: true }), {}),
      );
      setForm((currentForm) => ({ ...currentForm, ...validation.sanitizedForm }));

      if (!validation.isValid) {
        setMessage('Corrige los campos marcados antes de continuar.');
        return;
      }
    }

    if (!isSupabaseConfigured) {
      if (mode === 'login') {
        setMessage('SesiÃ³n iniciada localmente.');
        onAuthSuccess?.({ authData: null, profile: { email: form.email } });
        return;
      }

      setMessage('Configura Supabase en .env para activar este flujo.');
      return;
    }

    try {
      setIsSubmitting(true);

      if (mode === 'login') {
        const authData = await signInAdministrator(form.email, form.password);
        const profile = await getCurrentProfile();
        setMessage('Sesion iniciada correctamente.');
        onAuthSuccess?.({ authData, profile });
      }

      if (mode === 'register') {
        const authData = await registerAdministrator(form);
        clearRegistrationAttempts();
        setMessage('Registro creado. Revisa el correo de confirmacion si Supabase lo solicita.');
        if (authData?.session) {
          const profile = await getCurrentProfile();
          onAuthSuccess?.({ authData, profile });
        }
      }

      if (mode === 'recovery') {
        await requestPasswordReset(form.email);
        setMessage('Enlace de recuperaciÃ³n enviado al correo registrado.');
      }
    } catch (error) {
      if (mode === 'register') {
        const lock = recordFailedRegistrationAttempt();
        setMessage(lock.locked ? formatLockMessage(lock.remainingSeconds) : normalizeRegistrationError(error.message));
      } else {
        setMessage(error.message);
      }
    } finally {
      setIsSubmitting(false);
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
              onSubmit={handleSecureSubmit}
              onTogglePassword={() => setShowPassword((current) => !current)}
              isSubmitting={isSubmitting}
            />
          )}

          {mode === 'register' && (
            <RegisterForm
              form={form}
              message={message}
              availability={availability}
              fieldTouched={fieldTouched}
              isSubmitting={isSubmitting}
              showConfirmPassword={showConfirmPassword}
              showPassword={showPassword}
              onFieldChange={updateField}
              onFieldBlur={touchField}
              onModeChange={changeMode}
              onSubmit={handleSecureSubmit}
              onToggleConfirmPassword={() => setShowConfirmPassword((current) => !current)}
              onTogglePassword={() => setShowPassword((current) => !current)}
            />
          )}

          {mode === 'recovery' && (
            <RecoveryForm
              form={form}
              message={message}
              isSubmitting={isSubmitting}
              onFieldChange={updateField}
              onModeChange={changeMode}
              onSubmit={handleSecureSubmit}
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
  isSubmitting,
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

        <button className="primary-action" type="submit" disabled={isSubmitting}>
          {isSubmitting ? <span className="button-spinner" aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
          {isSubmitting ? 'Ingresando...' : 'Ingresar'}
        </button>
        <p
          className="text-center text-[12px] font-semibold leading-snug text-red-700"
          style={{ color: '#b53131', margin: '2px 0 0', textAlign: 'center' }}
        >
          Solo propietarios de parqueaderos autorizados pueden iniciar sesión.
        </p>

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
  availability,
  fieldTouched,
  form,
  isSubmitting,
  message,
  showConfirmPassword,
  showPassword,
  onFieldBlur,
  onFieldChange,
  onModeChange,
  onSubmit,
  onToggleConfirmPassword,
  onTogglePassword,
}) {
  const validation = validateAdminRegistration(form, availability);
  const canSubmit = validation.isValid && !isSubmitting;

  function getFieldState(field) {
    const hasValue = Boolean(String(form[field] ?? '').trim());
    const shouldShow = Boolean(fieldTouched[field] || hasValue);
    if (!shouldShow) return {};
    return {
      error: validation.errors[field],
      status: validation.errors[field] ? 'invalid' : 'valid',
    };
  }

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
            <FieldShell label="Nombre" htmlFor="first-name" reserveMessage {...getFieldState('firstName')}>
              <span className="input-control">
                <UserRound size={17} aria-hidden="true" />
                <input
                  id="first-name"
                  type="text"
                  maxLength={adminRegistrationLimits.firstName}
                  value={form.firstName}
                  onChange={(event) => onFieldChange('firstName', event.target.value)}
                  onBlur={() => onFieldBlur('firstName')}
                  placeholder="Ej: Juan"
                  aria-invalid={Boolean(validation.errors.firstName)}
                  aria-describedby="first-name-error"
                  required
                />
              </span>
            </FieldShell>

            <FieldShell label="Apellidos" htmlFor="last-name" reserveMessage {...getFieldState('lastName')}>
              <span className="input-control">
                <UserRound size={17} aria-hidden="true" />
                <input
                  id="last-name"
                  type="text"
                  maxLength={adminRegistrationLimits.lastName}
                  value={form.lastName}
                  onChange={(event) => onFieldChange('lastName', event.target.value)}
                  onBlur={() => onFieldBlur('lastName')}
                  placeholder="Ej: Perez Garcia"
                  aria-invalid={Boolean(validation.errors.lastName)}
                  aria-describedby="last-name-error"
                  required
                />
              </span>
            </FieldShell>

            <FieldShell label="Correo Electrónico" htmlFor="register-email" reserveMessage {...getFieldState('email')}>
              <span className="input-control">
                <Mail size={17} aria-hidden="true" />
                <input
                  id="register-email"
                  type="email"
                  maxLength={adminRegistrationLimits.email}
                  value={form.email}
                  onChange={(event) => onFieldChange('email', event.target.value)}
                  onBlur={() => onFieldBlur('email')}
                  placeholder="juan.perez@empresa.com"
                  aria-invalid={Boolean(validation.errors.email)}
                  aria-describedby="register-email-error"
                  required
                />
              </span>
            </FieldShell>

            <FieldShell label="Teléfono" htmlFor="phone" reserveMessage {...getFieldState('phone')}>
              <span className="input-control">
                <Phone size={17} aria-hidden="true" />
                <input
                  id="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(event) => onFieldChange('phone', event.target.value)}
                  onBlur={() => onFieldBlur('phone')}
                  placeholder="300 123 4567"
                  maxLength={adminRegistrationLimits.phone}
                  aria-invalid={Boolean(validation.errors.phone)}
                  aria-describedby="phone-error"
                  required
                />
              </span>
            </FieldShell>
          </div>
        </FormSection>

        <FormSection icon={<LockKeyhole size={18} aria-hidden="true" />} title="Datos de Acceso">
          <div className="register-grid">
            <FieldShell className="wide-field" label="Usuario" htmlFor="username" reserveMessage {...getFieldState('username')}>
              <span className="input-control">
                <AtSign size={17} aria-hidden="true" />
                <input
                  id="username"
                  type="text"
                  maxLength={adminRegistrationLimits.username}
                  value={form.username}
                  onChange={(event) => onFieldChange('username', event.target.value)}
                  onBlur={() => onFieldBlur('username')}
                  placeholder="juanperez_admin"
                  aria-invalid={Boolean(validation.errors.username)}
                  aria-describedby="username-error"
                  required
                />
              </span>
            </FieldShell>

            <FieldShell label="Contraseña" htmlFor="register-password" reserveMessage {...getFieldState('password')}>
              <span className="input-control">
                <KeyRound size={17} aria-hidden="true" />
                <input
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  minLength="8"
                  maxLength={adminRegistrationLimits.password}
                  value={form.password}
                  onChange={(event) => onFieldChange('password', event.target.value)}
                  onBlur={() => onFieldBlur('password')}
                  placeholder="********"
                  aria-invalid={Boolean(validation.errors.password)}
                  aria-describedby="register-password-error"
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
            </FieldShell>

            <FieldShell label="Confirmar Contraseña" htmlFor="confirm-password" reserveMessage {...getFieldState('confirmPassword')}>
              <span className="input-control">
                <ShieldCheck size={17} aria-hidden="true" />
                <input
                  id="confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  minLength="8"
                  maxLength={adminRegistrationLimits.confirmPassword}
                  value={form.confirmPassword}
                  onChange={(event) => onFieldChange('confirmPassword', event.target.value)}
                  onBlur={() => onFieldBlur('confirmPassword')}
                  placeholder="********"
                  aria-invalid={Boolean(validation.errors.confirmPassword)}
                  aria-describedby="confirm-password-error"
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
            </FieldShell>
          </div>
        </FormSection>

        <SecurityBlock />

        <button className="primary-action" type="submit" disabled={!canSubmit}>
          {isSubmitting ? <span className="button-spinner" aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
          {isSubmitting ? 'Registrando...' : 'Registrarse'}
        </button>
      </form>

      <p className="mode-switch mode-switch--small">
        ¿Ya tienes una cuenta?
        <button type="button" onClick={() => onModeChange('login')}>
          Inicia sesión aquí
        </button>
      </p>

      {message && <p className="form-message">{message}</p>}
    </>
  );
}

function RecoveryForm({ form, isSubmitting, message, onFieldChange, onModeChange, onSubmit }) {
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

        <button className="primary-action" type="submit" disabled={isSubmitting}>
          {isSubmitting ? <span className="button-spinner" aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
          {isSubmitting ? 'Enviando...' : 'Enviar enlace'}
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

function FieldShell({
  children,
  className = '',
  error = '',
  helpText = '',
  htmlFor,
  label,
  reserveMessage = false,
  status = '',
}) {
  const shouldRenderMessage = Boolean(helpText || error || reserveMessage);

  return (
    <label className={`field-shell ${status ? `field-shell--${status}` : ''} ${className}`} htmlFor={htmlFor}>
      <span>{label}</span>
      {children}
      {helpText && (
        <small className="field-help" id={`${htmlFor}-help`}>
          {helpText}
        </small>
      )}
      {shouldRenderMessage && !helpText && (
        <small
          className={`field-error ${error ? '' : 'field-error--empty'}`}
          id={`${htmlFor}-error`}
          role={error ? 'alert' : undefined}
          aria-hidden={error ? undefined : 'true'}
        >
          {error || ' '}
        </small>
      )}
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

function normalizeRegistrationError(message = '') {
  const normalizedMessage = message.toLowerCase();

  if (normalizedMessage.includes('correo') || normalizedMessage.includes('email')) {
    return 'Este correo ya se encuentra registrado.';
  }

  if (normalizedMessage.includes('usuario') || normalizedMessage.includes('username')) {
    return 'Nombre de usuario no disponible.';
  }

  if (normalizedMessage.includes('rate') || normalizedMessage.includes('too many')) {
    return 'Demasiados intentos. Espera unos minutos antes de volver a intentar.';
  }

  return message || 'No fue posible completar el registro. Revisa los datos e inténtalo nuevamente.';
}

export default AuthPanel;
