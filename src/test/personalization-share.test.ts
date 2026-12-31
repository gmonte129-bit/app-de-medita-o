import {describe,it,expect} from 'vitest';
import {buildMeditationBrief,chooseMeditationAngle,meditationAngles} from '@/lib/meditation-personalization';
import {socialShareUrl} from '@/lib/social-share';
const content={verse_id:1,welcome:'Ana, este dia tem sido difícil.',context:'Contexto',reflection:'Você está preocupada com a reunião.',practice:'Prepare uma pergunta para a reunião.',prayer:'Deus, ajuda Ana, em nome de Jesus.'};
describe('Meditações personalizadas',()=>{
 it('usa o nome e as reflexões anteriores mesmo quando os sentimentos se repetem',()=>{const brief=buildMeditationBrief(' Ana ',[{id:'a',mood:'Ansioso',feeling:'Reunião no trabalho',content},{id:'b',mood:'Ansioso',feeling:'Reunião no trabalho',content:{...content,practice:'Converse com uma pessoa de confiança.'}}]);expect(brief.nome).toBe('Ana');expect(brief.historico_recente[0]?.reflexao).toBe(content.reflection);expect(brief.historico_recente[1]?.pratica).toBe('Converse com uma pessoa de confiança.');});
 it('varia a abordagem conforme a caminhada avança',()=>{expect(chooseMeditationAngle('a')).not.toBe(chooseMeditationAngle('b'));expect(meditationAngles).toContain(chooseMeditationAngle('a'));});
 it('não inventa nome ou histórico para uma primeira meditação',()=>{expect(buildMeditationBrief('',[]).nome).toBeNull();expect(buildMeditationBrief(null,[]).historico_recente).toEqual([]);});
 it('usa no máximo cinco meditações recentes sem enviar anotações pessoais',()=>{const rows=Array.from({length:10},(_,i)=>({id:String(i),mood:'Ansioso',feeling:'Trabalho',content,note:'anotação privada'}));const brief=buildMeditationBrief('Ana',rows);expect(brief.historico_recente).toHaveLength(5);expect(JSON.stringify(brief)).not.toContain('anotação privada');});
});
describe('Compartilhamento nas redes',()=>{
 it('preserva o versículo em português no WhatsApp e Twitter',()=>{const text='Esperança & fé — João 3:16';expect(new URL(socialShareUrl('whatsapp',text,'https://refugio.test')).searchParams.get('text')).toBe(text);expect(new URL(socialShareUrl('twitter',text,'https://refugio.test')).searchParams.get('text')).toBe(text);});
 it('não compartilha o endereço privado do diário no Facebook',()=>{const url=new URL(socialShareUrl('facebook','Palavra','https://refugio.test'));expect(url.searchParams.get('u')).toBe('https://refugio.test');expect(url.pathname).toBe('/sharer/sharer.php');});
 it('abre o Instagram sem fingir publicação automática',()=>{expect(socialShareUrl('instagram','Palavra','https://refugio.test')).toBe('https://www.instagram.com/');});
});
