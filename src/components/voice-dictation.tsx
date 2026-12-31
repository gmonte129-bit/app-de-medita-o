import {useEffect,useRef,useState} from 'react';
import {Mic,Square} from 'lucide-react';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';

type SpeechResult = {isFinal:boolean; [index:number]:{transcript:string}|undefined};
export type DictationRecognition = {
 lang:string; continuous:boolean; interimResults:boolean;
 onresult:((event:{results:ArrayLike<SpeechResult>;resultIndex:number})=>void)|null;
 onerror:((event:{error:string})=>void)|null;
 onend:(()=>void)|null;
 start:()=>void;stop:()=>void;abort:()=>void;
};
type SpeechWindow = Window & {SpeechRecognition?:new()=>DictationRecognition;webkitSpeechRecognition?:new()=>DictationRecognition};

export function VoiceDictation({value,onChange,maxLength,disabled=false}:{value:string;onChange:(text:string)=>void;maxLength:number;disabled?:boolean}){
 const [supported,setSupported]=useState<boolean|null>(null),[consent,setConsent]=useState(false),[listening,setListening]=useState(false),[interim,setInterim]=useState(''),[status,setStatus]=useState('');
 const recognition=useRef<DictationRecognition|null>(null);
 const latest=useRef({value,onChange,maxLength});latest.current={value,onChange,maxLength};
 function cancel(){const active=recognition.current;recognition.current=null;if(active){active.onresult=null;active.onerror=null;active.onend=null;active.abort();}}
 useEffect(()=>{const w=window as SpeechWindow;setSupported(Boolean(w.SpeechRecognition??w.webkitSpeechRecognition));const hide=()=>{if(document.hidden){cancel();setListening(false);setInterim('');setStatus('Ditado interrompido. Revise o texto antes de continuar.');}};document.addEventListener('visibilitychange',hide);return()=>{document.removeEventListener('visibilitychange',hide);cancel();};},[]);
 useEffect(()=>{if(disabled){cancel();setListening(false);setInterim('');}},[disabled]);
 function start(){
  setConsent(false);const w=window as SpeechWindow,Constructor=w.SpeechRecognition??w.webkitSpeechRecognition;if(!Constructor)return;
  cancel();const active=new Constructor();recognition.current=active;active.lang='pt-BR';active.continuous=true;active.interimResults=true;
  active.onresult=event=>{
   if(recognition.current!==active)return;let final='',preview='';
   for(let i=event.resultIndex;i<event.results.length;i++){const result=event.results[i];const text=result?.[0]?.transcript??'';if(result?.isFinal)final+=`${text} `;else preview+=text;}
   if(final.trim()){const current=latest.current;const text=`${current.value}${current.value&&!/\s$/.test(current.value)?' ':''}${final.trim()}`.slice(0,current.maxLength);latest.current={...current,value:text};current.onChange(text);if(text.length>=current.maxLength){active.stop();setStatus('Limite de texto atingido. Revise antes de enviar.');}}
   setInterim(preview);
  };
  active.onerror=event=>{setInterim('');setListening(false);setStatus(event.error==='not-allowed'||event.error==='service-not-allowed'?'O microfone não foi autorizado. Você pode continuar digitando.':event.error==='no-speech'?'Não consegui ouvir. Tente novamente ou continue digitando.':'Não foi possível usar o ditado. Confira sua conexão ou continue digitando.');};
  active.onend=()=>{if(recognition.current!==active)return;recognition.current=null;setListening(false);setInterim('');setStatus(previous=>previous||'Ditado encerrado. Revise o texto antes de enviar ou guardar.');};
  try{setStatus('');setListening(true);active.start();}catch{cancel();setListening(false);setStatus('Não foi possível iniciar o microfone. Você pode continuar digitando.');}
 }
 return <div className="voice-dictation">
  <button type="button" className="secondary-button" disabled={disabled||supported!==true} onClick={()=>{if(listening){recognition.current?.stop();setListening(false);setInterim('');setStatus('Ditado encerrado. Revise o texto antes de enviar ou guardar.');}else setConsent(true);}}>{listening?<Square size={15}/>:<Mic size={16}/>} {listening?'Parar ditado':'Falar em vez de digitar'}</button>
  <p className="subtext" role="status">{supported===false?'Este navegador não oferece ditado. Use o microfone do teclado do celular ou continue digitando.':listening?`Ouvindo… ${interim||'Fale com calma.'}`:status||'O microfone só é ativado com sua autorização. Revise o texto antes de enviar.'}</p>
  <Dialog open={consent} onOpenChange={setConsent}><DialogContent className="voice-consent"><DialogTitle>Permitir relato por voz?</DialogTitle><DialogDescription>O navegador transforma sua fala em texto e pode enviar o áudio ao serviço de reconhecimento que ele utiliza. Continue apenas se concordar. O Refúgio não guarda a gravação; o texto só é enviado quando você tocar em receber meditação ou guardar anotação.</DialogDescription><button type="button" className="primary-button" onClick={start}>Permitir ditado</button><button type="button" className="secondary-button" onClick={()=>setConsent(false)}>Continuar digitando</button></DialogContent></Dialog>
 </div>;
}