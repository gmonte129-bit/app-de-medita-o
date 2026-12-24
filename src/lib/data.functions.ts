import {createServerFn} from '@tanstack/react-start';
import type { SupabaseClient } from '@supabase/supabase-js';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import { getZonedDayRange } from '@/lib/timezone';

export const chapterData=createServerFn({method:'GET'}).inputValidator(d=>z.object({book:z.string().max(80),chapter:z.number().int().min(1).max(150)}).parse(d)).handler(async({data})=>{const {createClient}=await import('@supabase/supabase-js');const db=createClient(process.env['SUPABASE_URL']!,process.env['SUPABASE_PUBLISHABLE_KEY']!);const {data:rows,error}=await db.from('bible_verses').select('*').eq('book',data.book).eq('chapter',data.chapter).order('verse');if(error)throw error;return rows as {id:number;book:string;chapter:number;verse:number;text:string}[];});
export const verseData=createServerFn({method:'GET'}).inputValidator(d=>z.number().int().positive().parse(d)).handler(async({data})=>{const {createClient}=await import('@supabase/supabase-js');const db=createClient(process.env['SUPABASE_URL']!,process.env['SUPABASE_PUBLISHABLE_KEY']!);const {data:row,error}=await db.from('bible_verses').select('*').eq('id',data).single();if(error)throw new Error('Versículo não encontrado.');return row as {id:number;book:string;chapter:number;verse:number;text:string};});

export const journalData=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({page:z.number().int().min(0),favorite:z.boolean(),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')),timeZone:z.string().min(1).max(80).default('UTC')}).parse(d)).handler(async({data,context})=>{let query=context.supabase.from('meditations').select('id,mood,favorite,created_at,verse_id,bible_verses(book,chapter,verse)').order('created_at',{ascending:false}).order('id').range(data.page*20,data.page*20+19);if(data.favorite)query=query.eq('favorite',true);if(data.date){const range=getZonedDayRange(data.date,data.timeZone);query=query.gte('created_at',range.start).lt('created_at',range.end);}const {data:rows,error}=await query;if(error)throw error;return rows;});
export const meditationData=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.string().uuid().parse(d)).handler(async({data,context})=>{const {data:row,error}=await context.supabase.from('meditations').select('*,bible_verses(*)').eq('id',data).single();if(error)throw new Error('Meditação não encontrada.');return row;});
export const saveMeditation=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({id:z.string().uuid(),favorite:z.boolean(),amen:z.boolean(),note:z.string().max(5000)}).parse(d)).handler(async({data,context})=>{const {id,...fields}=data;const {error}=await context.supabase.from('meditations').update(fields).eq('id',id).eq('user_id',context.userId);if(error)throw error;return {ok:true};});
export const imagesData=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{const {data,error}=await context.supabase.from('verse_images').select('*,bible_verses(*)').order('created_at',{ascending:false}).limit(30);if(error)throw error;return data;});
export const settingsData=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{const [{data:profile,error:profileError},{data:reminders,error:reminderError}]=await Promise.all([context.supabase.from('profiles').select('*').eq('id',context.userId).single(),context.supabase.from('prayer_reminders').select('*').order('time')]);if(profileError)throw profileError;if(reminderError)throw reminderError;return {profile,reminders:reminders??[]};});
export const saveSettings=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({display_name:z.string().trim().max(80),theme:z.enum(['light','dark'])}).parse(d)).handler(async({context,data})=>{const {error}=await context.supabase.from('profiles').update(data).eq('id',context.userId);if(error)throw error;return {ok:true};});
export const saveReminder=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({time:z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/),days:z.array(z.number().int().min(0).max(6)).min(1).max(7),message:z.string().trim().min(1).max(200)}).parse(d)).handler(async({context,data})=>{const {error}=await context.supabase.from('prayer_reminders').insert({...data,user_id:context.userId});if(error)throw error;return {ok:true};});
export const deleteReminder=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.string().uuid().parse(d)).handler(async({context,data})=>{const {error}=await context.supabase.from('prayer_reminders').delete().eq('id',data).eq('user_id',context.userId);if(error)throw error;return {ok:true};});
export const deleteAccount=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.literal('EXCLUIR').parse(d)).handler(async({context})=>{const {error}=await context.supabase.rpc('delete_refugio_account');if(error)throw error;return {ok:true};});

const pushTimeZone = z.string().min(1).max(80).refine((value) => {
  try { new Intl.DateTimeFormat('en-US', { timeZone: value }); return true; }
  catch { return false; }
}, 'Fuso horário inválido.');

export const pushPublicKey = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data:consent}=await context.supabase.from('consents').select('user_id').eq('user_id',context.userId).maybeSingle();
  if(!consent)throw new Error('Aceite os cuidados de privacidade antes de ativar alertas.');
  return process.env['VAPID_PUBLIC_KEY'] ?? null;
});

export const savePushSubscription = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({
  endpoint:z.string().url().max(2048),
  keys:z.object({p256dh:z.string().min(1).max(256),auth:z.string().min(1).max(256)}),
  timeZone:pushTimeZone,
}).parse(d)).handler(async({context,data})=>{
  const {data:consent}=await context.supabase.from('consents').select('user_id').eq('user_id',context.userId).maybeSingle();
  if(!consent)throw new Error('Aceite os cuidados de privacidade antes de ativar alertas.');
  if(new URL(data.endpoint).protocol!=='https:')throw new Error('Endpoint de notificação inválido.');
  const db=context.supabase as unknown as SupabaseClient;
  const {error}=await db.from('push_subscriptions').upsert({
    user_id:context.userId,endpoint:data.endpoint,p256dh:data.keys.p256dh,auth:data.keys.auth,
    time_zone:data.timeZone,updated_at:new Date().toISOString(),
  },{onConflict:'endpoint'});
  if(error)throw new Error('Não foi possível registrar este dispositivo para notificações.');
  return {ok:true};
});

export const removePushSubscription = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({endpoint:z.string().url().max(2048)}).parse(d)).handler(async({context,data})=>{
  const db=context.supabase as unknown as SupabaseClient;
  const {error}=await db.from('push_subscriptions').delete().eq('user_id',context.userId).eq('endpoint',data.endpoint);
  if(error)throw new Error('Não foi possível desativar as notificações neste dispositivo.');
  return {ok:true};
});

export const updateReminder = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({id:z.string().uuid(),enabled:z.boolean()}).parse(d)).handler(async({context,data})=>{
  const {error}=await context.supabase.from('prayer_reminders').update({enabled:data.enabled}).eq('id',data.id).eq('user_id',context.userId);
  if(error)throw new Error('Não foi possível atualizar este lembrete.');
  return {ok:true};
});
