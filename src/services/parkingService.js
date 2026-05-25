import { mockParkingLots } from '../data/mockParkingLots.js';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';

const PARKING_REQUESTS_TABLE = 'parking_lots';
const USERS_TABLE = 'profiles';

export async function getPublicParkingLots() {
  if (!isSupabaseConfigured) return mockParkingLots;

  try {
    const { data, error } = await supabase
      .from('parking_lots_public')
      .select('*')
      .order('name', { ascending: true });

    if (error || !data?.length) return mockParkingLots;

    const parkingLots = data.map(fromSupabaseParkingLot).filter(Boolean);
    return parkingLots.length > 0 ? parkingLots : mockParkingLots;
  } catch (error) {
    console.warn('Supabase no esta listo. Se usaran datos demo.', error);
    return mockParkingLots;
  }
}

export async function getParkingLotRequests() {
  if (!isSupabaseConfigured) return [];

  try {
    const { data, error } = await supabase
      .from(PARKING_REQUESTS_TABLE)
      .select(`
        id,
        name,
        address,
        phone,
        schedule,
        total_spaces,
        approval_status,
        created_at,
        updated_at,
        owner:profiles(first_name, last_name, username, phone, email)
      `);

    if (error || !data?.length) return [];

    return data.map(fromSupabaseParkingRequest).filter(Boolean);
  } catch (error) {
    console.warn('Solicitudes pendientes de conexion con la base de datos.', error);
    return [];
  }
}

export async function submitParkingLotRequest(form) {
  const fallbackRequest = toLocalParkingRequest(form);
  if (!isSupabaseConfigured) return fallbackRequest;

  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) return fallbackRequest;

    const { data, error } = await supabase
      .from(PARKING_REQUESTS_TABLE)
      .insert(toSupabaseParkingLotRequest(form, user.id))
      .select(`
        id,
        name,
        address,
        phone,
        schedule,
        total_spaces,
        approval_status,
        created_at,
        updated_at,
        owner:profiles(first_name, last_name, username, phone, email)
      `)
      .single();

    if (error || !data) return fallbackRequest;

    return fromSupabaseParkingRequest(data) ?? fallbackRequest;
  } catch (error) {
    console.warn('El registro quedo preparado localmente hasta conectar la base de datos.', error);
    return fallbackRequest;
  }
}

export async function updateParkingLotRequestStatus(requestId, status) {
  if (!isSupabaseConfigured || isLocalRecord(requestId)) return null;

  try {
    const { data, error } = await supabase
      .from(PARKING_REQUESTS_TABLE)
      .update({ approval_status: status })
      .eq('id', requestId)
      .select(`
        id,
        name,
        address,
        phone,
        schedule,
        total_spaces,
        approval_status,
        created_at,
        updated_at,
        owner:profiles(first_name, last_name, username, phone, email)
      `)
      .single();

    if (error || !data) return null;
    return fromSupabaseParkingRequest(data);
  } catch (error) {
    console.warn('Estado actualizado localmente; Supabase aun no esta listo.', error);
    return null;
  }
}

export async function deleteParkingLotRequest(requestId) {
  if (!isSupabaseConfigured || isLocalRecord(requestId)) return false;

  try {
    const { error } = await supabase.from(PARKING_REQUESTS_TABLE).delete().eq('id', requestId);
    return !error;
  } catch (error) {
    console.warn('Solicitud eliminada localmente; Supabase aun no esta listo.', error);
    return false;
  }
}

export async function getRegisteredUsers() {
  if (!isSupabaseConfigured) return [];

  try {
    const { data, error } = await supabase
      .from(USERS_TABLE)
      .select('id, first_name, last_name, username, email, created_at')
      .order('created_at', { ascending: false });

    if (error || !data?.length) return [];

    return data.map(fromSupabaseUser).filter(Boolean);
  } catch (error) {
    console.warn('Usuarios pendientes de conexion con la base de datos.', error);
    return [];
  }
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

  const { data, error } = await supabase.auth.signUp({
    email: form.email,
    password: form.password,
    options: {
      data: {
        first_name: form.firstName,
        last_name: form.lastName,
        username: form.username,
        phone: form.phone,
        role: 'administrador',
      },
    },
  });

  if (error) throw error;
  return data;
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

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error('Debes iniciar sesión como administrador.');

  const payload = toSupabaseParkingLot(form, user.id);
  const { data, error } = await supabase.from('parking_lots').upsert(payload).select().single();

  if (error) throw error;
  return data;
}

export async function updateParkingAvailability(parkingLotId, availableSpaces) {
  ensureSupabase();
  if (!parkingLotId) throw new Error('Selecciona un parqueadero.');

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) throw userError;
  if (!user) throw new Error('Debes iniciar sesión para actualizar cupos.');

  const { error: updateError } = await supabase
    .from('parking_lots')
    .update({ available_spaces: availableSpaces })
    .eq('id', parkingLotId);

  if (updateError) throw updateError;

  const { error: historyError } = await supabase.from('availability_history').insert({
    parking_lot_id: parkingLotId,
    available_spaces: availableSpaces,
    registered_by: user.id,
  });

  if (historyError) throw historyError;
}

function ensureSupabase() {
  if (!isSupabaseConfigured) throw new Error('Configura Supabase en el archivo .env.');
}

function fromSupabaseParkingLot(row) {
  const totalSpaces = Number(row.total_spaces ?? row.totalSpaces ?? 0);
  const availableSpaces = Number(row.available_spaces ?? row.availableSpaces ?? 0);

  if (!row.id || !row.name || !Number.isFinite(totalSpaces)) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    address: row.address ?? 'Dirección pendiente',
    zone: row.zone ?? 'Ipiales',
    phone: row.phone ?? 'Sin telefono',
    schedule: row.schedule ?? 'Horario pendiente',
    rates: row.rates ?? 'Tarifa pendiente',
    totalSpaces,
    availableSpaces: Math.min(availableSpaces, totalSpaces),
    isActive: true,
    updatedAt: row.updated_at,
  };
}

function fromSupabaseParkingRequest(row) {
  if (!row?.id || !row?.name) return null;

  const createdAt = row.created_at ?? row.createdAt ?? new Date().toISOString();
  const owner = Array.isArray(row.owner) ? row.owner[0] : row.owner;

  return {
    id: row.id,
    name: row.name,
    address: row.address ?? 'Dirección pendiente',
    schedule: row.schedule ?? 'Horario pendiente',
    status: row.approval_status ?? row.status ?? 'pendiente',
    date: formatDisplayDate(createdAt),
    owner: getOwnerName(owner),
    phone: row.phone ?? owner?.phone ?? 'Teléfono pendiente',
    email: owner?.email ?? owner?.username ?? 'Correo pendiente',
    capacity: `${Number(row.total_spaces ?? row.totalSpaces ?? 0)} Vehiculos`,
    createdAt,
    updatedAt: row.updated_at ?? row.updatedAt ?? createdAt,
  };
}

function fromSupabaseUser(row) {
  if (!row?.id && !row?.username && !row?.email) return null;

  const createdAt = row.created_at ?? row.createdAt ?? new Date().toISOString();

  return {
    id: row.id ?? row.username ?? row.email,
    name: [row.first_name, row.last_name].filter(Boolean).join(' ') || row.username || 'Usuario ParkNow',
    email: row.email ?? row.username ?? 'Correo pendiente',
    registeredAt: formatDisplayDate(createdAt),
    createdAt,
  };
}

function toSupabaseParkingLot(form, ownerId) {
  const payload = {
    owner_id: ownerId,
    name: form.name,
    address: form.address,
    zone: form.zone,
    phone: form.phone,
    schedule: form.schedule,
    rates: form.rates,
    total_spaces: Number(form.totalSpaces),
    available_spaces: Number(form.availableSpaces),
    is_active: Boolean(form.isActive),
  };

  if (form.id && !String(form.id).startsWith('demo')) {
    payload.id = form.id;
  }

  return payload;
}

function toSupabaseParkingLotRequest(form, ownerId) {
  const totalSpaces = Number(form.totalSpaces ?? form.capacity ?? 1);

  return {
    owner_id: ownerId,
    name: form.name,
    address: form.address,
    zone: form.zone ?? 'Ipiales',
    phone: form.phone,
    schedule: form.schedule ?? `${form.opening} - ${form.closing}`,
    rates: form.rates ?? `Carro ${form.carRate} / Moto ${form.motoRate}`,
    total_spaces: Number.isFinite(totalSpaces) ? totalSpaces : 1,
    available_spaces: Number(form.availableSpaces ?? form.capacity ?? 1),
    is_active: true,
    approval_status: 'pendiente',
  };
}

function toLocalParkingRequest(form) {
  const createdAt = new Date().toISOString();
  const capacity = Number(form.totalSpaces ?? form.capacity ?? 0);

  return {
    id: `local-${createRecordId()}`,
    name: form.name || 'Parqueadero pendiente',
    address: form.address || 'Dirección pendiente',
    schedule: form.schedule ?? `${form.opening} - ${form.closing}`,
    status: 'pendiente',
    date: formatDisplayDate(createdAt),
    owner: 'Administrador ParkNow',
    phone: form.phone || 'Teléfono pendiente',
    email: 'Correo pendiente',
    capacity: `${Number.isFinite(capacity) ? capacity : 0} Vehiculos`,
    createdAt,
    updatedAt: createdAt,
  };
}

function getOwnerName(owner) {
  if (!owner) return 'Administrador ParkNow';

  return [owner.first_name, owner.last_name].filter(Boolean).join(' ') || owner.username || 'Administrador ParkNow';
}

function formatDisplayDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha pendiente';

  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date).replace('.', '');
}

function createRecordId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.round(Math.random() * 10000)}`;
}

function isLocalRecord(recordId) {
  return String(recordId).startsWith('local-') || String(recordId).startsWith('demo');
}
