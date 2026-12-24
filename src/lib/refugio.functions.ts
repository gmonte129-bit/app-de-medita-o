import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { meditationInput, needsSupport } from './refugio';
export const dailyVerse = createServerFn({method:'GET'}).handler(async()=>{
 const {createClient}=await import('@supabase/supabase-js');
 const db=createClient(process.env['SUPABASE_URL']!,process.env['SUPABASE_PUBLISHABLE_KEY']!);
 const {data,error}=await db.from('bible_verses').select('*').eq('book','Salmos').eq('chapter',46).eq('verse',1).single();
 if(error) throw new Error('Não foi possível carregar o versículo.'); return data as {id:number;book:string;chapter:number;verse:number;text:string};
});
export const createMeditation = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>meditationInput.parse(d)).handler(async({data,context})=>{
 if(needsSupport(data.feeling))return {support:true as const};
 const {data:consent}=await context.supabase.from('consents').select('user_id').eq('user_id',context.userId).maybeSingle();if(!consent)throw new Error('Aceite os cuidados de privacidade antes de continuar.');
 const {runMeditation}=await import('./refugio.server');return runMeditation(data,context.supabase,context.userId);
});
export const createVerseImage = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(d=>z.object({verse_id:z.number().int().positive(),style:z.enum(['natureza','aquarela','minimalista']),format:z.enum(['1:1','9:16'])}).parse(d)).handler(async({data,context})=>{
 const {data:consent}=await context.supabase.from('consents').select('user_id').eq('user_id',context.userId).maybeSingle();if(!consent)throw new Error('Aceite os cuidados de privacidade.');
 const {runImage}=await import('./refugio.server');return runImage(data,context.supabase,context.userId);
});
