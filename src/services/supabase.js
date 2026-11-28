import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(url && key && !url.includes('YOUR_PROJECT') && !key.includes('YOUR_SUPABASE'))

export const supabase = isSupabaseConfigured
  ? createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  : null

export function requireSupabase() {
  if (!supabase) throw new Error('Supabase не подключён. Добавьте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в файл .env.')
  return supabase
}
