import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

type Reminder = { id: string; user_id: string; time: string; days: number[]; message: string; enabled: boolean };
type Subscription = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; time_zone: string };

function localClock(timeZone: string, now: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((part) => [part.type, part.value]));
  const weekdays: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    day: weekdays[parts.weekday],
    time: `${parts.hour}:${parts.minute}`,
    minuteOfDay: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

serve(async (request) => {
  const cronSecret = Deno.env.get('PUSH_CRON_SECRET');
  if (request.method === 'GET') {
    if (!cronSecret || request.headers.get('x-cron-secret') !== cronSecret) {
      return new Response('Unauthorized', { status: 401 });
    }
    const required = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'];
    const missing = required.filter((name) => !Deno.env.get(name));
    if (missing.length) return Response.json({ ready: false }, { status: 503 });
    try {
      webpush.setVapidDetails(
        Deno.env.get('VAPID_SUBJECT') ?? 'mailto:suporte@refugio.app',
        Deno.env.get('VAPID_PUBLIC_KEY')!,
        Deno.env.get('VAPID_PRIVATE_KEY')!,
      );
    } catch {
      return Response.json({ ready: false }, { status: 503 });
    }
    return Response.json({ ready: true }, { status: 200 });
  }
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!cronSecret || request.headers.get('x-cron-secret') !== cronSecret) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const vapidSubject = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:suporte@refugio.app';
  if (!supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey) {
    return Response.json({ error: 'Push service is not configured.' }, { status: 503 });
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  const dbFetch: typeof fetch = (input, init) => {
    const headers = new Headers(
      typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined,
    );
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    if (serviceRoleKey.startsWith('sb_secret_') && headers.get('Authorization') === `Bearer ${serviceRoleKey}`) {
      headers.delete('Authorization');
    }
    headers.set('apikey', serviceRoleKey);
    return fetch(input, { ...init, headers });
  };
  const db = createClient(supabaseUrl, serviceRoleKey, {
    global: { fetch: dbFetch },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const [{ data: reminders, error: remindersError }, { data: subscriptions, error: subscriptionsError }] = await Promise.all([
    db.from('prayer_reminders').select('id,user_id,time,days,message,enabled').eq('enabled', true),
    db.from('push_subscriptions').select('id,user_id,endpoint,p256dh,auth,time_zone'),
  ]);
  if (remindersError || subscriptionsError) {
    console.error('Push query failed', remindersError ?? subscriptionsError);
    return Response.json({ error: 'Could not load reminders.' }, { status: 500 });
  }

  const now = new Date();
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  for (const subscription of (subscriptions ?? []) as Subscription[]) {
    let clock;
    try { clock = localClock(subscription.time_zone || 'UTC', now); }
    catch { skipped += 1; continue; }
    const userReminders = ((reminders ?? []) as Reminder[]).filter((reminder) =>
      reminder.user_id === subscription.user_id && reminder.days.includes(clock.day)
    );
    for (const reminder of userReminders) {
      const [hour, minute] = reminder.time.split(':').map(Number);
      const elapsed = clock.minuteOfDay - (hour * 60 + minute);
      // Keep a five-minute retry window for transient push-provider errors.
      if (elapsed < 0 || elapsed > 4) continue;

      const { data: initialDelivery, error: deliveryError } = await db.from('push_deliveries')
        .select('id,attempts,last_attempt_at,sent_at')
        .eq('reminder_id', reminder.id)
        .eq('subscription_id', subscription.id)
        .eq('local_date', clock.date)
        .maybeSingle();
      let delivery = initialDelivery;
      if (deliveryError) { failed += 1; continue; }
      if (delivery?.sent_at || (delivery?.attempts ?? 0) >= 5) { skipped += 1; continue; }
      if (delivery?.last_attempt_at && now.getTime() - new Date(delivery.last_attempt_at).getTime() < 45_000) {
        skipped += 1; continue;
      }
      if (!delivery) {
        const inserted = await db.from('push_deliveries').insert({
          reminder_id: reminder.id, subscription_id: subscription.id, local_date: clock.date,
          attempts: 0,
        }).select('id,attempts,last_attempt_at,sent_at').single();
        if (inserted.error) {
          if (inserted.error.code === '23505') { skipped += 1; continue; }
          failed += 1; continue;
        }
        delivery = inserted.data;
      }

      const nextAttempt = (delivery.attempts ?? 0) + 1;
      await db.from('push_deliveries').update({ attempts: nextAttempt, last_attempt_at: now.toISOString() }).eq('id', delivery.id);
      try {
        await webpush.sendNotification(
          { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
          JSON.stringify({
            title: 'Um momento com Deus',
            body: reminder.message,
            url: '/',
            tag: `refugio-prayer-${reminder.id}`,
          }),
          { TTL: 300 },
        );
        await db.from('push_deliveries').update({ sent_at: new Date().toISOString() }).eq('id', delivery.id);
        sent += 1;
      } catch (error) {
        const statusCode = (error as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await db.from('push_subscriptions').delete().eq('id', subscription.id);
        } else {
          console.error('Push delivery failed', statusCode, error);
        }
        failed += 1;
      }
    }
  }
  return Response.json({ ok: true, sent, failed, skipped });
});
