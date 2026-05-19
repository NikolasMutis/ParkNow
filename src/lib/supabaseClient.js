import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = isValidSupabaseConfig(supabaseUrl, supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

function isValidSupabaseConfig(url, anonKey) {
  if (!url || !anonKey) return false;

  try {
    const parsedUrl = new URL(url);
    return parsedUrl.hostname.endsWith('.supabase.co') && anonKey.startsWith('eyJ');
  } catch {
    return false;
  }
}
