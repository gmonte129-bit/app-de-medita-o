import {describe,it,expect} from 'vitest';
import {needsSupport,reflectionSchema,meditationInput} from '@/lib/refugio';
describe('Regras de cuidado do Refúgio',()=>{
 it.each(['quero morrer','não quero mais viver','vou me cortar','quero tirar minha vida','estou pensando em suicídio'])('prioriza apoio para %s',s=>expect(needsSupport(s)).toBe(true));
 it('não trata ansiedade comum como risco imediato',()=>expect(needsSupport('Estou ansioso com o trabalho')).toBe(false));
 it('limita reflexão a 150 palavras',()=>{const c={verse_id:1,welcome:'Olá',context:'Contexto',practice:'Respire',prayer:'Deus, em nome de Jesus.',reflection:Array(150).fill('palavra').join(' ')};expect(reflectionSchema.safeParse(c).success).toBe(true);expect(reflectionSchema.safeParse({...c,reflection:c.reflection+' extra'}).success).toBe(false)});
 it('aceita somente os sentimentos propostos e relatos até mil caracteres',()=>{expect(meditationInput.safeParse({mood:'Grato',feeling:'Obrigado'}).success).toBe(true);expect(meditationInput.safeParse({mood:'Outro',feeling:''}).success).toBe(false);expect(meditationInput.safeParse({mood:'Grato',feeling:'x'.repeat(1001)}).success).toBe(false)});
});
