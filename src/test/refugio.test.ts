import {describe,it,expect} from 'vitest';
import {needsSupport,reflectionSchema,meditationInput,freshPassages} from '@/lib/refugio';
import {chooseThematicVerse,thematicVerses} from '@/lib/thematic-verses';
describe('Palavras temáticas automáticas',()=>{
 it('inclui esperança, refúgio, fé e alegria',()=>expect(new Set(thematicVerses.map(v=>v.theme))).toEqual(new Set(['Esperança','Refúgio','Fé','Alegria'])));
 it('escolhe aleatoriamente entre as referências temáticas',()=>{expect(chooseThematicVerse([],()=>0)).toEqual(thematicVerses[0]);expect(chooseThematicVerse([],()=>0.999)).toEqual(thematicVerses[15]);});
 it('não repete os versículos recentes em uma nova entrada ou geração',()=>{const first=chooseThematicVerse([],()=>0);const next=chooseThematicVerse([first.id],()=>0);expect(next.id).not.toBe(first.id);expect(chooseThematicVerse([first.id,next.id],()=>0).id).not.toBe(next.id);});
 it('mantém uma Palavra diferente mesmo ao esgotar o histórico',()=>{const ids=thematicVerses.map(v=>v.id);expect(chooseThematicVerse(ids,()=>0).id).not.toBe(ids[0]);});
 it('continua variando depois de muitas entradas',()=>{let recent:number[]=[];let previous:number|undefined;for(let entry=0;entry<50;entry++){const next=chooseThematicVerse(recent,()=>0);expect(next.id).not.toBe(previous);expect(thematicVerses.some(v=>v.id===next.id)).toBe(true);previous=next.id;recent=[next.id,...recent].slice(0,5);}});
});
describe('Regras de cuidado do Refúgio',()=>{
 it.each(['quero morrer','não quero mais viver','vou me cortar','quero tirar minha vida','estou pensando em suicídio'])('prioriza apoio para %s',s=>expect(needsSupport(s)).toBe(true));
 it('exclui passagens recentes sem alterar o texto bíblico',()=>{const passage={id:2,text:'Texto importado'};expect(freshPassages([{id:1,text:'Recente'},passage],[1])).toEqual([passage]);expect(freshPassages([{id:1}],[1])).toEqual([])});
 it('não trata ansiedade comum como risco imediato',()=>expect(needsSupport('Estou ansioso com o trabalho')).toBe(false));
 it('limita reflexão a 150 palavras',()=>{const c={verse_id:1,welcome:'Olá',context:'Contexto',practice:'Respire',prayer:'Deus, em nome de Jesus.',reflection:Array(150).fill('palavra').join(' ')};expect(reflectionSchema.safeParse(c).success).toBe(true);expect(reflectionSchema.safeParse({...c,reflection:c.reflection+' extra'}).success).toBe(false)});
 it('aceita somente os sentimentos propostos e relatos até mil caracteres',()=>{expect(meditationInput.safeParse({mood:'Grato',feeling:'Obrigado'}).success).toBe(true);expect(meditationInput.safeParse({mood:'Outro',feeling:''}).success).toBe(false);expect(meditationInput.safeParse({mood:'Grato',feeling:'x'.repeat(1001)}).success).toBe(false)});
});
