const LETTERS_AND_SPACES = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$/;
const USERNAME_PATTERN = /^[a-z0-9_]+$/;
const EMAIL_PATTERN = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'administrador',
  'root',
  'system',
  'soporte',
  'support',
  'superadmin',
  'parknow',
  'park_now',
  'moderador',
  'null',
  'undefined',
  'test',
]);

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  '10minutemail.com',
  '20minutemail.com',
  'anonaddy.com',
  'dispostable.com',
  'emailondeck.com',
  'fakeinbox.com',
  'getnada.com',
  'guerrillamail.com',
  'maildrop.cc',
  'mailinator.com',
  'mintemail.com',
  'moakt.com',
  'sharklasers.com',
  'temp-mail.org',
  'tempmail.com',
  'throwawaymail.com',
  'trashmail.com',
  'yopmail.com',
]);

export const adminRegistrationLimits = {
  firstName: 50,
  lastName: 60,
  email: 100,
  phone: 17,
  username: 30,
  password: 64,
  confirmPassword: 64,
};

export const adminRegistrationFieldNames = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'username',
  'password',
  'confirmPassword',
];

export function sanitizeRegistrationForm(form) {
  const firstName = sanitizePersonName(form.firstName, adminRegistrationLimits.firstName, true);
  const lastName = sanitizePersonName(form.lastName, adminRegistrationLimits.lastName, true);
  const email = sanitizeEmail(form.email);
  const phone = normalizeColombianPhone(form.phone);
  const username = sanitizeUsername(form.username);
  const password = sanitizePassword(form.password);
  const confirmPassword = sanitizePassword(form.confirmPassword);

  return {
    firstName,
    lastName,
    email,
    phone,
    username,
    password,
    confirmPassword,
  };
}

export function sanitizeRegistrationField(field, value, currentForm = {}) {
  const nextValue = String(value ?? '');

  if (field === 'firstName') return sanitizePersonName(nextValue, adminRegistrationLimits.firstName);
  if (field === 'lastName') return sanitizePersonName(nextValue, adminRegistrationLimits.lastName);
  if (field === 'email') return sanitizeEmail(nextValue);
  if (field === 'phone') return formatColombianPhoneInput(nextValue);
  if (field === 'username') return sanitizeUsername(nextValue);
  if (field === 'password' || field === 'confirmPassword') return sanitizePassword(nextValue);

  return String(currentForm[field] ?? nextValue);
}

export function validateAdminRegistration(form, availability = {}) {
  const sanitizedForm = sanitizeRegistrationForm(form);
  const errors = {};

  errors.firstName = validatePersonName(sanitizedForm.firstName, 'El nombre', 3, adminRegistrationLimits.firstName);
  errors.lastName = validatePersonName(sanitizedForm.lastName, 'Los apellidos', 3, adminRegistrationLimits.lastName);
  errors.email = validateEmail(sanitizedForm.email, availability.email);
  errors.phone = validatePhone(sanitizedForm.phone);
  errors.username = validateUsername(sanitizedForm.username, availability.username);
  errors.password = validatePassword(sanitizedForm.password);
  errors.confirmPassword = validatePasswordConfirmation(sanitizedForm.password, sanitizedForm.confirmPassword);

  return {
    errors,
    sanitizedForm,
    isValid: Object.values(errors).every((error) => !error),
  };
}

export function getPasswordChecks(password) {
  return [
    { key: 'length', label: '8 a 64 caracteres', valid: password.length >= 8 && password.length <= 64 },
    { key: 'uppercase', label: 'Una mayúscula', valid: /[A-ZÁÉÍÓÚÜÑ]/.test(password) },
    { key: 'lowercase', label: 'Una minúscula', valid: /[a-záéíóúüñ]/.test(password) },
    { key: 'number', label: 'Un número', valid: /\d/.test(password) },
    { key: 'symbol', label: 'Un símbolo', valid: /[^\w\sÁÉÍÓÚÜÑáéíóúüñ]/.test(password) },
    { key: 'spaces', label: 'Sin espacios', valid: !/\s/.test(password) },
  ];
}

export function getRegistrationAttemptLock() {
  const lockRaw = window.localStorage.getItem('parknow_register_lock_until');
  const attemptsRaw = window.localStorage.getItem('parknow_register_failed_attempts');
  const lockUntil = Number(lockRaw || 0);
  const now = Date.now();

  if (lockUntil > now) {
    return {
      locked: true,
      remainingSeconds: Math.ceil((lockUntil - now) / 1000),
    };
  }

  if (lockUntil) {
    window.localStorage.removeItem('parknow_register_lock_until');
    window.localStorage.removeItem('parknow_register_failed_attempts');
  }

  return {
    locked: false,
    attempts: Number(attemptsRaw || 0),
    remainingSeconds: 0,
  };
}

export function recordFailedRegistrationAttempt() {
  const lock = getRegistrationAttemptLock();
  const attempts = (lock.attempts || 0) + 1;

  window.localStorage.setItem('parknow_register_failed_attempts', String(attempts));

  if (attempts >= 5) {
    const lockUntil = Date.now() + 10 * 60 * 1000;
    window.localStorage.setItem('parknow_register_lock_until', String(lockUntil));
    return { locked: true, remainingSeconds: 600 };
  }

  return { locked: false, attempts };
}

export function clearRegistrationAttempts() {
  window.localStorage.removeItem('parknow_register_lock_until');
  window.localStorage.removeItem('parknow_register_failed_attempts');
}

export function formatLockMessage(remainingSeconds) {
  const minutes = Math.ceil(remainingSeconds / 60);
  return `Demasiados intentos fallidos. Inténtalo nuevamente en ${minutes} min.`;
}

function sanitizePersonName(value, maxLength, trimEnd = false) {
  const cleanedValue = stripDangerousText(value)
    .replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]/g, '')
    .replace(/\s+/g, ' ')
    .trimStart();

  return capitalizeWords((trimEnd ? cleanedValue.trimEnd() : cleanedValue).slice(0, maxLength));
}

function sanitizeEmail(value) {
  return stripDangerousText(value)
    .toLowerCase()
    .replace(/\s+/g, '')
    .slice(0, adminRegistrationLimits.email);
}

function sanitizeUsername(value) {
  return stripDangerousText(value)
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, adminRegistrationLimits.username);
}

function sanitizePassword(value) {
  return String(value ?? '')
    .replace(/\s/g, '')
    .slice(0, adminRegistrationLimits.password);
}

function stripDangerousText(value) {
  return String(value ?? '')
    .normalize('NFC')
    .replace(/[<>"'`;\\]/g, '')
    .replace(/[\u0000-\u001f\u007f]/g, '');
}

function capitalizeWords(value) {
  return value.replace(/(^|\s)([a-záéíóúüñ])/g, (match) => match.toLocaleUpperCase('es-CO'));
}

function formatColombianPhoneInput(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  const localDigits = digits.startsWith('57') && digits.length > 10 ? digits.slice(2) : digits;
  const mobileDigits = localDigits.slice(0, 10);

  if (mobileDigits.length <= 3) return mobileDigits;
  if (mobileDigits.length <= 6) return `${mobileDigits.slice(0, 3)} ${mobileDigits.slice(3)}`;
  return `${mobileDigits.slice(0, 3)} ${mobileDigits.slice(3, 6)} ${mobileDigits.slice(6)}`;
}

function normalizeColombianPhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  const localDigits = digits.startsWith('57') && digits.length > 10 ? digits.slice(2) : digits;
  return localDigits.slice(0, 10);
}

function validatePersonName(value, label, minLength, maxLength) {
  if (!value.trim()) return `${label} es obligatorio.`;
  if (value.trim().length < minLength) return `${label} debe tener mínimo ${minLength} caracteres.`;
  if (value.length > maxLength) return `${label} no puede superar ${maxLength} caracteres.`;
  if (!LETTERS_AND_SPACES.test(value)) return `${label} solo puede contener letras y espacios.`;
  if (/\s{2,}/.test(value)) return `${label} no puede tener espacios consecutivos.`;
  return '';
}

function validateEmail(value, availability) {
  const domain = value.split('@')[1] ?? '';

  if (!value) return 'El correo electrónico es obligatorio.';
  if (value.length > adminRegistrationLimits.email) return 'El correo no puede superar 100 caracteres.';
  if (/\s/.test(value)) return 'El correo no puede contener espacios.';
  if (!EMAIL_PATTERN.test(value)) return 'Ingresa un correo electrónico válido.';
  if (!domain.includes('.')) return 'El dominio del correo no es válido.';
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return 'No se permiten correos temporales o desechables.';
  if (availability === 'taken') return 'Este correo ya se encuentra registrado.';
  return '';
}

function validatePhone(value) {
  if (!value) return 'El teléfono es obligatorio.';
  if (!/^\d+$/.test(value)) return 'El teléfono solo debe contener números.';
  if (value.length !== 10) return 'Ingresa exactamente 10 dígitos colombianos.';
  if (!/^3[0-9]{9}$/.test(value)) return 'El número móvil colombiano debe iniciar por 3.';
  return '';
}

function validateUsername(value, availability) {
  if (!value) return 'El usuario es obligatorio.';
  if (value.length < 5) return 'El usuario debe tener mínimo 5 caracteres.';
  if (value.length > adminRegistrationLimits.username) return 'El usuario no puede superar 30 caracteres.';
  if (!USERNAME_PATTERN.test(value)) return 'Usa solo letras, números y guion bajo.';
  if (RESERVED_USERNAMES.has(value)) return 'Este nombre de usuario está reservado.';
  if (availability === 'taken') return 'Nombre de usuario no disponible.';
  return '';
}

function validatePassword(value) {
  if (!value) return 'La contraseña es obligatoria.';
  if (value.length < 8) return 'La contraseña debe tener mínimo 8 caracteres.';
  if (value.length > adminRegistrationLimits.password) return 'La contraseña no puede superar 64 caracteres.';
  if (/\s/.test(value)) return 'La contraseña no puede contener espacios.';
  if (getPasswordChecks(value).some((check) => !check.valid)) {
    return 'Usa una contraseña fuerte con mayúscula, minúscula, número y símbolo.';
  }
  return '';
}

function validatePasswordConfirmation(password, confirmPassword) {
  if (!confirmPassword) return 'Confirma tu contraseña.';
  if (password !== confirmPassword) return 'Las contraseñas no coinciden.';
  return '';
}
