import { z } from 'zod';
export const moods = ['Grato','Alegre','Em paz','Ansioso','Triste','Cansado','Com medo','Irritado','Sozinho','Confuso'] as const;
export const meditationInput = z.object({ mood:z.enum(moods), feeling:z.string().trim().max(1000) });
export const reflectionSchema = z.object({ verse_id:z.number().int().positive(), welcome:z.string().max(1000), context:z.string().max(2000), reflection:z.string().refine(s=>s.trim().split(/\s+/).length<=150,'Reflexão muito longa'), practice:z.string().max(1000), prayer:z.string().max(1500) });
export function needsSupport(text:string) { return /suic[ií]d|me\s+matar|quero\s+morrer|n[aã]o\s+quero\s+(mais\s+)?viver|tirar\s+(a\s+)?(minha\s+)?vida|auto[ -]?les[aã]o|me\s+(cortar|machucar|ferir)|acabar\s+com\s+(tudo|minha\s+vida)/i.test(text); }
export const credit = 'Bíblia Livre (BLIVRE) · Diego Santos, Mario Sérgio e Marco Teles · CC BY 3.0 Brasil · fonte consultada em dezembro de 2026.';

export function freshPassages<T extends {id:number}>(passages:T[],recentIds:number[]){const recent=new Set(recentIds);return passages.filter(p=>!recent.has(p.id));}
