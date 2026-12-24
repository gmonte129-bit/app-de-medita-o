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
if (!url || !key) throw new Error('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY.');

for (const table of ['push_subscriptions', 'push_deliveries']) {
  const response = await fetch(`${url}/rest/v1/${table}?select=id&limit=1`, {
    headers: supabaseAuthHeaders(key),
  });
  if (!response.ok) throw new Error(`A tabela ${table} não está disponível (HTTP ${response.status}). Aplique a migração do Supabase.`);
  console.log(`Tabela ${table}: disponível.`);
}

const edge = await fetch(`${url}/functions/v1/send-prayer-pushes`, { method: 'GET' });
if (edge.status !== 405) {
  throw new Error(`Edge Function send-prayer-pushes não respondeu como publicada (HTTP ${edge.status}). Faça o deploy da função.`);
}
console.log('Edge Function send-prayer-pushes: publicada e respondendo.');
