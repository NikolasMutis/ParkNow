import { mockParkingLots } from '../data/mockParkingLots.js';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';
import { sanitizeRegistrationForm, validateAdminRegistration } from '../utils/adminRegistrationValidation.js';

export async function getPublicParkingLots() {
  if (!isSupabaseConfigured) return mockParkingLots;

  try {
    const { data, error } = await supabase
      .from('parqueaderos_publicos')
      .select('*')
      .order('nombre', { ascending: true });

    if (error || !data?.length) return mockParkingLots;

    const parkingLots = data.map(fromSupabaseParkingLot).filter(Boolean);
    return parkingLots.length > 0 ? parkingLots : mockParkingLots;
  } catch (error) {
    console.warn('Supabase no esta listo. Se usaran datos demo.', error);
    return mockParkingLots;
  }
}

export async function getCurrentSession() {
  ensureSupabase();

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session ?? null;
}

export async function getCurrentProfile() {
  ensureSupabase();

  const user = await getCurrentUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('perfiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (error) throw error;
  return data ? fromSupabaseProfile(data) : null;
}

export async function signInAdministrator(email, password) {
  ensureSupabase();

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOutAdministrator() {
  if (!isSupabaseConfigured) return;

  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function registerAdministrator(form) {
  ensureSupabase();

  const availability = await checkAdministratorRegistrationAvailability(form.email, form.username);
  const validation = validateAdminRegistration(form, availability);
  if (!validation.isValid) {
    const firstError = Object.values(validation.errors).find(Boolean);
    throw new Error(firstError || 'Revisa los datos del formulario.');
  }

  const sanitizedForm = validation.sanitizedForm;

  const { data, error } = await supabase.auth.signUp({
    email: sanitizedForm.email,
    password: sanitizedForm.password,
    options: {
      data: {
        first_name: sanitizedForm.firstName,
        last_name: sanitizedForm.lastName,
        username: sanitizedForm.username,
        phone: sanitizedForm.phone,
        role: 'administrador',
      },
    },
  });

  if (error) throw error;
  return data;
}

export async function checkAdministratorRegistrationAvailability(email, username) {
  if (!isSupabaseConfigured) return {};

  const sanitizedForm = sanitizeRegistrationForm({ email, username });

  try {
    const { data, error } = await supabase.rpc('verificar_disponibilidad_registro_admin', {
      correo_consulta: sanitizedForm.email,
      usuario_consulta: sanitizedForm.username,
    });

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;

    return {
      email: result?.correo_disponible === false ? 'taken' : 'available',
      username: result?.usuario_disponible === false ? 'taken' : 'available',
    };
  } catch (error) {
    console.warn('No se pudo verificar disponibilidad en Supabase.', error);
    return {};
  }
}

export async function signOutCurrentUser() {
  ensureSupabase();

  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function requestPasswordReset(email) {
  ensureSupabase();

  const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  });

  if (error) throw error;
  return data;
}

export async function upsertParkingLot(form) {
  ensureSupabase();

  const user = await getCurrentUser();
  if (!user) throw new Error('Debes iniciar sesion como administrador.');

  const payload = toSupabaseParkingLot(form, user.id);
  const { data, error } = await supabase.from('parqueaderos').upsert(payload).select().single();

  if (error) throw error;
  return fromSupabaseParkingLot(data);
}

export async function getMyParkingLots() {
  ensureSupabase();

  const user = await getCurrentUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('parqueaderos')
    .select('*')
    .eq('administrador_id', user.id)
    .order('actualizado_en', { ascending: false });

  if (error) throw error;
  return (data ?? []).map(fromSupabaseParkingLot).filter(Boolean);
}

export async function getParkingSpaces(parkingLotId) {
  ensureSupabase();
  if (!parkingLotId || isDemoId(parkingLotId)) return [];

  const { data, error } = await supabase
    .from('puestos_parqueadero')
    .select('id, parqueadero_id, indice_posicion, etiqueta, estado, actualizado_en')
    .eq('parqueadero_id', parkingLotId)
    .order('indice_posicion', { ascending: true });

  if (error) throw error;
  return (data ?? []).map(fromSupabaseParkingSpace);
}

export async function updateParkingSpaceStatus(spaceId, status) {
  ensureSupabase();
  if (!spaceId || isDemoId(spaceId)) throw new Error('Este puesto no existe en Supabase.');

  const { data, error } = await supabase
    .from('puestos_parqueadero')
    .update({ estado: toSupabaseSpaceStatus(status) })
    .eq('id', spaceId)
    .select('id, parqueadero_id, indice_posicion, etiqueta, estado, actualizado_en')
    .single();

  if (error) throw error;
  return fromSupabaseParkingSpace(data);
}

export async function getAdminParkingRequests() {
  ensureSupabase();

  const { data, error } = await supabase
    .from('solicitudes_parqueaderos_admin')
    .select('*')
    .order('creado_en', { ascending: false });

  if (error) throw error;
  return (data ?? []).map(fromSupabaseParkingRequest);
}

export async function updateParkingApprovalStatus(parkingLotId, status) {
  ensureSupabase();
  if (!parkingLotId || isDemoId(parkingLotId)) return null;

  const { data, error } = await supabase
    .from('parqueaderos')
    .update({ estado_aprobacion: toSupabaseApprovalStatus(status) })
    .eq('id', parkingLotId)
    .select()
    .single();

  if (error) throw error;
  return fromSupabaseParkingLot(data);
}

export async function deleteParkingLot(parkingLotId) {
  ensureSupabase();
  if (!parkingLotId || isDemoId(parkingLotId)) return;

  const { error } = await supabase.from('parqueaderos').delete().eq('id', parkingLotId);
  if (error) throw error;
}

export async function getRegisteredUsers() {
  ensureSupabase();

  const { data, error } = await supabase
    .from('usuarios_registrados_admin')
    .select('*')
    .order('creado_en', { ascending: false });

  if (error) throw error;
  return (data ?? []).map(fromSupabaseRegisteredUser);
}

export async function uploadParkingImage(file, folderId) {
  ensureSupabase();

  const fileExt = file.name.split('.').pop();
  const fileName = `${folderId}/imagen_${Date.now()}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from('imagenes-parqueaderos')
    .upload(fileName, file, { cacheControl: '3600', upsert: true });

  if (uploadError) throw new Error(`No se pudo subir la imagen: ${uploadError.message}`);

  const { data: urlData } = supabase.storage
    .from('imagenes-parqueaderos')
    .getPublicUrl(fileName);

  return urlData.publicUrl;
}

export async function updateParkingAvailability(parkingLotId, availableSpaces) {
  ensureSupabase();
  if (!parkingLotId) throw new Error('Selecciona un parqueadero.');

  const user = await getCurrentUser();
  if (!user) throw new Error('Debes iniciar sesion para actualizar cupos.');

  const { error: updateError } = await supabase
    .from('parqueaderos')
    .update({ espacios_disponibles: availableSpaces })
    .eq('id', parkingLotId);

  if (updateError) throw updateError;

  const { error: historyError } = await supabase.from('historial_disponibilidad').insert({
    parqueadero_id: parkingLotId,
    espacios_disponibles: availableSpaces,
    registrado_por: user.id,
  });

  if (historyError) throw historyError;
}

function ensureSupabase() {
  if (!isSupabaseConfigured) throw new Error('Configura Supabase en el archivo .env.');
}

async function getCurrentUser() {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session) return null;

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    if (error.name === 'AuthSessionMissingError') return null;
    throw error;
  }

  return user ?? null;
}

function fromSupabaseProfile(row) {
  return {
    id: row.id,
    firstName: row.nombres ?? '',
    lastName: row.apellidos ?? '',
    name: [row.nombres, row.apellidos].filter(Boolean).join(' ').trim(),
    email: row.correo ?? '',
    username: row.nombre_usuario ?? '',
    phone: row.telefono ?? '',
    role: row.rol ?? 'administrador',
    createdAt: row.creado_en,
    updatedAt: row.actualizado_en,
  };
}

function fromSupabaseParkingLot(row) {
  const totalSpaces = Number(row.capacidad_total ?? row.totalSpaces ?? 0);
  const availableSpaces = Number(row.espacios_disponibles ?? row.availableSpaces ?? 0);
  const latitude = row.latitud === null || row.latitud === undefined ? null : Number(row.latitud);
  const longitude = row.longitud === null || row.longitud === undefined ? null : Number(row.longitud);

  if (!row.id || !row.nombre || !Number.isFinite(totalSpaces)) {
    return null;
  }

  return {
    id: row.id,
    name: row.nombre,
    address: row.direccion ?? 'Direccion pendiente',
    zone: row.zona ?? 'Ipiales',
    phone: row.telefono ?? 'Sin telefono',
    schedule: row.horario ?? 'Horario pendiente',
    rates: row.tarifas ?? 'Tarifa pendiente',
    parkingCategory: row.categoria_parqueadero ?? '',
    motoRate: formatMoneyForDisplay(row.tarifa_moto_hora_inicial ?? row.tarifa_moto),
    carRate: formatMoneyForDisplay(row.tarifa_carro_hora_inicial ?? row.tarifa_carro),
    carInitialRate: formatMoneyForDisplay(row.tarifa_carro_hora_inicial ?? row.tarifa_carro),
    carAdditionalRate: formatMoneyForDisplay(row.tarifa_carro_hora_adicional),
    carDailyRate: formatMoneyForDisplay(row.tarifa_carro_24_horas),
    motoInitialRate: formatMoneyForDisplay(row.tarifa_moto_hora_inicial ?? row.tarifa_moto),
    motoAdditionalRate: formatMoneyForDisplay(row.tarifa_moto_hora_adicional),
    motoDailyRate: formatMoneyForDisplay(row.tarifa_moto_24_horas),
    opening: formatTimeForDisplay(row.hora_apertura),
    closing: formatTimeForDisplay(row.hora_cierre),
    latitude: Number.isFinite(latitude) ? latitude : null,
    longitude: Number.isFinite(longitude) ? longitude : null,
    totalSpaces,
    availableSpaces: Math.min(availableSpaces, totalSpaces),
    isActive: row.activo ?? true,
    status: getBinaryAvailabilityStatus(totalSpaces, availableSpaces, row.estado_disponibilidad),
    approvalStatus: row.estado_aprobacion,
    imageUrl: row.imagen_url ?? null,
    ownerId: row.administrador_id ?? null,
    updatedAt: row.actualizado_en,
    createdAt: row.creado_en,
  };
}

function fromSupabaseParkingSpace(row) {
  return {
    id: row.id,
    parkingLotId: row.parqueadero_id,
    label: row.etiqueta,
    position: row.indice_posicion,
    status: row.estado === 'disponible' ? 'available' : 'occupied',
    updatedAt: row.actualizado_en,
  };
}

function fromSupabaseParkingRequest(row) {
  return {
    id: row.id,
    name: row.nombre,
    address: row.direccion,
    zone: row.zona ?? '',
    phone: row.telefono_administrador ?? row.telefono,
    parkingPhone: row.telefono,
    schedule: row.horario,
    rates: row.tarifas,
    parkingCategory: row.categoria_parqueadero ?? '',
    carInitialRate: formatMoneyForDisplay(row.tarifa_carro_hora_inicial),
    carAdditionalRate: formatMoneyForDisplay(row.tarifa_carro_hora_adicional),
    carDailyRate: formatMoneyForDisplay(row.tarifa_carro_24_horas),
    motoInitialRate: formatMoneyForDisplay(row.tarifa_moto_hora_inicial),
    motoAdditionalRate: formatMoneyForDisplay(row.tarifa_moto_hora_adicional),
    motoDailyRate: formatMoneyForDisplay(row.tarifa_moto_24_horas),
    opening: formatTimeForDisplay(row.hora_apertura),
    closing: formatTimeForDisplay(row.hora_cierre),
    status: row.estado_aprobacion,
    date: formatDateForDisplay(row.creado_en),
    owner: row.nombre_administrador ?? 'Administrador ParkNow',
    ownerId: row.administrador_id,
    phoneOwner: row.telefono_administrador,
    email: row.correo_administrador,
    capacity: `${row.capacidad_total ?? 0} Vehiculos`,
    totalSpaces: row.capacidad_total ?? 0,
    availableSpaces: row.espacios_disponibles ?? 0,
    imageUrl: row.imagen_url ?? null,
    rejectionReason: row.motivo_rechazo ?? '',
    createdAt: row.creado_en,
    updatedAt: row.actualizado_en,
  };
}

function fromSupabaseRegisteredUser(row) {
  const name = [row.nombres, row.apellidos].filter(Boolean).join(' ').trim();

  return {
    id: row.id,
    name: name || row.nombre_usuario || row.correo,
    email: row.correo,
    username: row.nombre_usuario,
    phone: row.telefono,
    role: row.rol,
    registeredAt: formatDateForDisplay(row.creado_en),
  };
}

function toSupabaseParkingLot(form, ownerId) {
  const totalSpaces = Math.max(Math.round(Number(form.totalSpaces ?? form.capacity ?? 1)), 1);
  const availableSpaces = Math.min(
    Math.max(Math.round(Number(form.availableSpaces ?? totalSpaces)), 0),
    totalSpaces,
  );

  const payload = {
    administrador_id: ownerId,
    nombre: form.name,
    direccion: form.address,
    zona: form.zone,
    telefono: form.phone,
    horario: form.opening || form.closing ? formatSchedule(form.opening, form.closing) : form.schedule ?? 'Horario pendiente',
    tarifas: formatRates(form),
    categoria_parqueadero: form.parkingCategory || null,
    tarifa_moto: toNullableMoney(form.motoInitialRate ?? form.motoRate),
    tarifa_carro: toNullableMoney(form.carInitialRate ?? form.carRate),
    tarifa_carro_hora_inicial: toNullableMoney(form.carInitialRate),
    tarifa_carro_hora_adicional: toNullableMoney(form.carAdditionalRate),
    tarifa_carro_24_horas: toNullableMoney(form.carDailyRate),
    tarifa_moto_hora_inicial: toNullableMoney(form.motoInitialRate),
    tarifa_moto_hora_adicional: toNullableMoney(form.motoAdditionalRate),
    tarifa_moto_24_horas: toNullableMoney(form.motoDailyRate),
    hora_apertura: toNullableTime(form.opening),
    hora_cierre: toNullableTime(form.closing),
    latitud: toNullableNumber(form.latitude),
    longitud: toNullableNumber(form.longitude),
    capacidad_total: Number.isFinite(totalSpaces) ? totalSpaces : 1,
    espacios_disponibles: Number.isFinite(availableSpaces) ? availableSpaces : 0,
    activo: form.isActive ?? true,
    imagen_url: form.imageUrl || null,
  };

  if (form.id && !String(form.id).startsWith('demo')) {
    payload.id = form.id;
  }

  return payload;
}

function toNullableNumber(value) {
  if (value === '' || value === null || value === undefined) return null;

  const parsedValue = Number(value);
  return Number.isFinite(parsedValue) ? parsedValue : null;
}

function toNullableMoney(value) {
  if (value === '' || value === null || value === undefined) return null;

  const normalizedValue = String(value).replace(/[^\d]/g, '');
  const parsedValue = Number(normalizedValue);

  return Number.isFinite(parsedValue) ? parsedValue : null;
}

function toNullableTime(value) {
  if (!value) return null;

  const normalizedValue = String(value).trim();
  const timeWithSecondsMatch = normalizedValue.match(/^([01]\d|2[0-3]):([0-5]\d):[0-5]\d$/);
  if (timeWithSecondsMatch) return `${timeWithSecondsMatch[1]}:${timeWithSecondsMatch[2]}`;

  const twentyFourHourMatch = normalizedValue.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (twentyFourHourMatch) return normalizedValue;

  const twelveHourMatch = normalizedValue.match(/^(\d{1,2}):([0-5]\d)\s*(AM|PM)$/i);
  if (!twelveHourMatch) return null;

  let hours = Number(twelveHourMatch[1]);
  const minutes = twelveHourMatch[2];
  const period = twelveHourMatch[3].toUpperCase();

  if (period === 'PM' && hours < 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;

  return `${String(hours).padStart(2, '0')}:${minutes}`;
}

function formatSchedule(opening, closing) {
  if (opening && closing) return `${opening} - ${closing}`;
  return 'Horario pendiente';
}

function formatRates(form) {
  if (form.carInitialRate || form.motoInitialRate) {
    const category = form.parkingCategory ? `Categoria ${form.parkingCategory}` : 'Categoria pendiente';
    const carRates = [
      form.carInitialRate ? `Carro hora inicial ${formatMoneyForDisplay(form.carInitialRate)}` : null,
      form.carAdditionalRate ? `hora adicional ${formatMoneyForDisplay(form.carAdditionalRate)}` : null,
      form.carDailyRate ? `24 horas ${formatMoneyForDisplay(form.carDailyRate)}` : null,
    ].filter(Boolean).join(', ');
    const motoRates = [
      form.motoInitialRate ? `Moto hora inicial ${formatMoneyForDisplay(form.motoInitialRate)}` : null,
      form.motoAdditionalRate ? `hora adicional ${formatMoneyForDisplay(form.motoAdditionalRate)}` : null,
      form.motoDailyRate ? `24 horas ${formatMoneyForDisplay(form.motoDailyRate)}` : null,
    ].filter(Boolean).join(', ');

    return [category, carRates, motoRates].filter(Boolean).join(' / ');
  }

  if (form.motoRate && form.carRate) return `Moto ${form.motoRate} / Carro ${form.carRate}`;
  if (form.motoRate) return `Moto ${form.motoRate}`;
  if (form.carRate) return `Carro ${form.carRate}`;
  if (form.rates) return form.rates;
  return 'Tarifa pendiente';
}

function formatMoneyForDisplay(value) {
  if (value === null || value === undefined || value === '') return '';

  const parsedValue = Number(value);
  if (!Number.isFinite(parsedValue)) return String(value);

  return `$ ${new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0,
  }).format(parsedValue)}`;
}

function formatTimeForDisplay(value) {
  if (!value) return '';

  const [hours = '', minutes = ''] = String(value).split(':');
  if (!hours || !minutes) return String(value);
  return `${hours.padStart(2, '0')}:${minutes}`;
}

function formatDateForDisplay(value) {
  if (!value) return '';

  try {
    return new Intl.DateTimeFormat('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(value));
  } catch {
    return String(value);
  }
}

function getBinaryAvailabilityStatus(totalSpaces, availableSpaces, explicitStatus) {
  if (explicitStatus === 'lleno' || availableSpaces <= 0) return 'lleno';
  if (!totalSpaces) return 'disponible';
  return 'disponible';
}

function toSupabaseSpaceStatus(status) {
  return status === 'available' ? 'disponible' : 'ocupado';
}

function toSupabaseApprovalStatus(status) {
  if (status === 'aprobado' || status === 'rechazado') return status;
  return 'pendiente';
}

function isDemoId(value) {
  return String(value).startsWith('demo');
}
