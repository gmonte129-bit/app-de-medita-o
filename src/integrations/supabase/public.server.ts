import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

function isOpaqueSupabaseKey(value: string) {
  return value.startsWith('sb_publishable_') || value.startsWith('sb_secret_');
}

function createPublicServerFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) {
      new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    }
    if (isOpaqueSupabaseKey(key) && headers.get('Authorization') === `Bearer ${key}`) {
      headers.delete('Authorization');
    }
    headers.set('apikey', key);
    return fetch(input, { ...init, headers });
  };
}

export function createSupabasePublicServerClient() {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) {
    throw new Error('As configurações públicas do Supabase não estão disponíveis no servidor.');
  }
  return createClient<Database>(url, key, {
    global: { fetch: createPublicServerFetch(key) },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
