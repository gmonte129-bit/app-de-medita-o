import process from 'node:process';

function supabaseAuthHeaders(key) {
  const headers = { apikey: key };
  if (!key.startsWith('sb_secret_') && !key.startsWith('sb_publishable_')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const cronSecret = process.env.PUSH_CRON_SECRET;
if (!url || !key || !cronSecret) throw new Error('Defina SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY e PUSH_CRON_SECRET.');

for (const table of ['push_subscriptions', 'push_deliveries']) {
  const response = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, {
    headers: supabaseAuthHeaders(key),
  });
  if (!response.ok) throw new Error(`A tabela ${table} não está disponível (HTTP ${response.status}). Aplique a migração do Supabase.`);
  console.log(`Tabela ${table}: disponível.`);
}

const edge = await fetch(`${url}/functions/v1/send-prayer-pushes`, {
  method: 'GET',
  headers: { 'x-cron-secret': cronSecret },
});
if (!edge.ok || !(await edge.json()).ready) {
  throw new Error(`Edge Function send-prayer-pushes ausente ou sem secrets (HTTP ${edge.status}). Faça o deploy e configure VAPID/cron.`);
}
console.log('Edge Function send-prayer-pushes: publicada e configurada.');

const cron = await fetch(`${url}/rest/v1/rpc/refugio_push_cron_is_scheduled`, {
  method: 'POST',
  headers: { ...supabaseAuthHeaders(key), 'Content-Type': 'application/json' },
  body: '{}',
});
if (!cron.ok || (await cron.json()) !== true) {
  throw new Error('O job refugio-prayer-pushes não está agendado/ativo no Supabase Cron.');
}
console.log('Supabase Cron: job refugio-prayer-pushes ativo.');
