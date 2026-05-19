import { mockParkingLots } from '../data/mockParkingLots.js';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js';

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

export async function signInAdministrator(email, password) {
  ensureSupabase();

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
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
  if (!user) throw new Error('Debes iniciar sesion como administrador.');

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
  if (!user) throw new Error('Debes iniciar sesion para actualizar cupos.');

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
  const latitude = Number(row.latitude);
  const longitude = Number(row.longitude);

  if (!row.id || !row.name || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    address: row.address ?? 'Direccion pendiente',
    zone: row.zone ?? 'Ipiales',
    phone: row.phone ?? 'Sin telefono',
    schedule: row.schedule ?? 'Horario pendiente',
    rates: row.rates ?? 'Tarifa pendiente',
    latitude,
    longitude,
    totalSpaces,
    availableSpaces: Math.min(availableSpaces, totalSpaces),
    isActive: true,
    updatedAt: row.updated_at,
    mapPosition: estimateMapPosition(latitude, longitude),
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
    latitude: Number(form.latitude),
    longitude: Number(form.longitude),
    total_spaces: Number(form.totalSpaces),
    available_spaces: Number(form.availableSpaces),
    is_active: Boolean(form.isActive),
  };

  if (form.id && !String(form.id).startsWith('demo')) {
    payload.id = form.id;
  }

  return payload;
}

function estimateMapPosition(latitude, longitude) {
  const x = ((longitude + 77.655) / 0.03) * 100;
  const y = ((0.84 - latitude) / 0.035) * 100;

  return {
    x: Math.min(88, Math.max(12, x)),
    y: Math.min(84, Math.max(16, y)),
  };
}
