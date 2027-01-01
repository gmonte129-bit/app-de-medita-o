import {useState} from 'react';
import {afterEach,describe,it,expect,vi} from 'vitest';
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react';
import {BreathingGuide} from '@/components/breathing-guide';
import {VoiceDictation,type DictationRecognition} from '@/components/voice-dictation';

afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();});
describe('Respiração no seu ritmo',()=>{
 it('só inicia ao tocar, alterna inspiração e expiração e preserva a pausa',()=>{
  vi.useFakeTimers();render(<BreathingGuide/>);
  act(()=>vi.advanceTimersByTime(4000));expect(screen.getByRole('timer')).toHaveTextContent('60 segundos');
  fireEvent.click(screen.getByRole('button',{name:'Começar respiração'}));expect(screen.getByRole('heading',{name:'Inspire'})).toBeVisible();
  act(()=>vi.advanceTimersByTime(4000));expect(screen.getByRole('heading',{name:'Expire'})).toBeVisible();
  fireEvent.click(screen.getByRole('button',{name:'Pausar respiração'}));act(()=>vi.advanceTimersByTime(5000));expect(screen.getByRole('timer')).toHaveTextContent('56 segundos');
  fireEvent.click(screen.getByRole('button',{name:'Continuar respiração'}));act(()=>vi.advanceTimersByTime(6000));expect(screen.getByRole('heading',{name:'Inspire'})).toBeVisible();
 });
 it('termina em um minuto e recomeça sem iniciar sozinha',()=>{
  vi.useFakeTimers();render(<BreathingGuide/>);fireEvent.click(screen.getByRole('button',{name:'Começar respiração'}));act(()=>vi.advanceTimersByTime(60000));expect(screen.getByRole('timer')).toHaveTextContent('Concluído');expect(screen.queryByRole('button',{name:'Pausar respiração'})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Recomeçar'}));act(()=>vi.advanceTimersByTime(10000));expect(screen.getByRole('timer')).toHaveTextContent('60 segundos');
 });
});

let active:DictationRecognition;
const start=vi.fn(),stop=vi.fn(),abort=vi.fn();
function mockSpeech(){start.mockClear();stop.mockClear();abort.mockClear();
 class Recognition {lang='';continuous=false;interimResults=false;onresult:DictationRecognition['onresult']=null;onerror:DictationRecognition['onerror']=null;onend:DictationRecognition['onend']=null;start=start;stop=stop;abort=abort;constructor(){active=this;}}
 vi.stubGlobal('SpeechRecognition',Recognition);
}
function Editor({limit=1000}:{limit?:number}){const [text,setText]=useState('Meu relato');return <><textarea aria-label="Texto" value={text} onChange={e=>setText(e.target.value)}/><VoiceDictation value={text} onChange={setText} maxLength={limit}/></>;}
function begin(){fireEvent.click(screen.getByRole('button',{name:'Falar em vez de digitar'}));fireEvent.click(screen.getByRole('button',{name:'Permitir ditado'}));}
describe('Ditado com revisão',()=>{
 it('exige autorização antes do microfone e permite cancelar sem enviar áudio',()=>{
  mockSpeech();render(<Editor/>);expect(start).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Falar em vez de digitar'}));expect(start).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Continuar digitando'}));expect(start).not.toHaveBeenCalled();
 });
 it('mostra fala parcial e acrescenta texto confirmado sem apagar a escrita',()=>{
  mockSpeech();render(<Editor/>);begin();expect(start).toHaveBeenCalledTimes(1);expect(active.lang).toBe('pt-BR');
  act(()=>active.onresult?.({resultIndex:0,results:[{isFinal:false,0:{transcript:'Estou cansado'}}]}));expect(screen.getByRole('status')).toHaveTextContent('Estou cansado');expect(screen.getByRole('textbox',{name:'Texto'})).toHaveValue('Meu relato');
  fireEvent.change(screen.getByRole('textbox',{name:'Texto'}),{target:{value:'Hoje'}});
  act(()=>active.onresult?.({resultIndex:0,results:[{isFinal:true,0:{transcript:'Estou cansado'}}]}));expect(screen.getByRole('textbox',{name:'Texto'})).toHaveValue('Hoje Estou cansado');
  fireEvent.click(screen.getByRole('button',{name:'Parar ditado'}));expect(stop).toHaveBeenCalledTimes(1);
 });
 it.each([1000,5000])('respeita o limite de %i caracteres no relato ou anotação',limit=>{
  mockSpeech();render(<Editor limit={limit}/>);begin();act(()=>active.onresult?.({resultIndex:0,results:[{isFinal:true,0:{transcript:'x'.repeat(limit)}}]}));expect((screen.getByRole('textbox',{name:'Texto'}) as HTMLTextAreaElement).value).toHaveLength(limit);expect(stop).toHaveBeenCalled();
 });
 it('preserva o texto se a permissão for recusada e encerra ao sair',()=>{
  mockSpeech();const {unmount}=render(<Editor/>);begin();act(()=>active.onerror?.({error:'not-allowed'}));expect(screen.getByRole('status')).toHaveTextContent('não foi autorizado');expect(screen.getByRole('textbox',{name:'Texto'})).toHaveValue('Meu relato');unmount();expect(abort).toHaveBeenCalled();
 });
 it('mantém uma alternativa quando o navegador não tem reconhecimento',()=>{
  vi.stubGlobal('SpeechRecognition',undefined);vi.stubGlobal('webkitSpeechRecognition',undefined);render(<Editor/>);expect(screen.getByRole('button',{name:'Falar em vez de digitar'})).toBeDisabled();expect(screen.getByRole('status')).toHaveTextContent('microfone do teclado');
 });
});