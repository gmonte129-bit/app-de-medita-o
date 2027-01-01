import {useEffect,useState} from 'react';
import {Leaf,Pause,Play,RotateCcw} from 'lucide-react';

export function BreathingGuide(){
 const [seconds,setSeconds]=useState(0),[running,setRunning]=useState(false),[session,setSession]=useState(0);
 const complete=seconds>=60,inhale=seconds%10<4;
 useEffect(()=>{if(!running)return;const timer=window.setInterval(()=>setSeconds(s=>Math.min(60,s+1)),1000);return()=>window.clearInterval(timer);},[running]);
 useEffect(()=>{if(complete)setRunning(false);},[complete]);
 useEffect(()=>{const hide=()=>{if(document.hidden)setRunning(false);};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[]);
 const phase=complete?'Um instante de cuidado':seconds===0&&!running?'No seu ritmo':inhale?'Inspire':'Expire';
 return <section className="panel breathing-panel">
  <div className="eyebrow">UM MINUTO PARA DESACELERAR</div>
  <div key={session} className={`breathing-orbit ${running?'is-running':''}`} aria-hidden="true"><div className="breathing-circle"><Leaf size={38} strokeWidth={1}/></div></div>
  <h2 aria-live="polite">{phase}</h2>
  <p className="subtext">{complete?'Você pode continuar no seu tempo.':running?(inhale?'Entre com o ar suavemente, sem forçar.':'Solte o ar devagar, sem prender a respiração.'):'Acomode-se e solte os ombros. Comece quando quiser.'}</p>
  <p className="breathing-time" role="timer">{complete?'Concluído':`${60-seconds} segundos restantes`}</p>
  <div className="actions justify-center">{!complete&&<button type="button" className="secondary-button" onClick={()=>setRunning(v=>!v)}>{running?<Pause size={16}/>:<Play size={16}/>} {running?'Pausar respiração':seconds?'Continuar respiração':'Começar respiração'}</button>}<button type="button" className="secondary-button" onClick={()=>{setRunning(false);setSeconds(0);setSession(s=>s+1);}}><RotateCcw size={16}/>Recomeçar</button></div>
  <p className="subtext">Sugestão: inspire por 4 segundos e expire por 6, sem prender o ar. Não force esse ritmo. Se sentir desconforto ou tontura, pare e respire normalmente. Você pode pausar ou sair a qualquer momento.</p>
 </section>;
}