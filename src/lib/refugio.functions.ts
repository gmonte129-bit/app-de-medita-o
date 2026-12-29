import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {getCookie,setCookie,setResponseHeader} from '@tanstack/react-start/server';
import {chooseThematicVerse} from './thematic-verses';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { meditationInput, needsSupport } from './refugio';
export const dailyVerse = createServerFn({method:'GET'}).inputValidator(d=>z.object({surface:z.enum(['home','images']).default('home'),exclude:z.number().int().positive().optional()}).parse(d??{})).handler(async({data:input})=>{
 setResponseHeader('Cache-Control','private, no-store');
 const cookieName=`refugio-verses-${input.surface}`;
 const recent=(getCookie(cookieName)??'').split(',').map(Number).filter(id=>Number.isSafeInteger(id)&&id>0).slice(0,5);
 const selected=chooseThematicVerse(input.exclude?[input.exclude,...recent]:recent);
 const {publicBible}=await import('./public-bible.server');
 const db=publicBible();
 const {data,error}=await db.from('bible_verses').select('id,book,chapter,verse,text').eq('id',selected.id).single();
 if(error) throw new Error('Não foi possível carregar o versículo.');
 setCookie(cookieName,[selected.id,...recent.filter(id=>id!==selected.id)].slice(0,5).join(','),{httpOnly:true,secure:true,sameSite:'none',partitioned:true,path:'/',maxAge:60*60*24*30});
 return {...data,theme:selected.theme};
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
