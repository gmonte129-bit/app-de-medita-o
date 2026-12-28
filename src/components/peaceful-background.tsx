import {useEffect,useRef,useState} from 'react';
import {Pause,Play} from 'lucide-react';
export function PeacefulBackground({videoUrl,poster}:{videoUrl:string;poster:string}){
 const video=useRef<HTMLVideoElement>(null);const [playing,setPlaying]=useState(false);const [enabled,setEnabled]=useState(false);
 useEffect(()=>{const preference=window.matchMedia('(prefers-reduced-motion: reduce)');if(!preference.matches){setEnabled(true);setPlaying(true);}const changed=()=>{if(preference.matches){video.current?.pause();setPlaying(false);}};preference.addEventListener('change',changed);return()=>preference.removeEventListener('change',changed)},[]);
 useEffect(()=>{if(!enabled)return;if(playing)video.current?.play().catch(()=>setPlaying(false));else video.current?.pause()},[playing,enabled]);
 return <><video ref={video} className="peaceful-video" aria-label="Paisagem do Refúgio" src={enabled?videoUrl:undefined} poster={poster} muted loop playsInline preload={enabled?'auto':'none'} onPlaying={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onError={()=>setPlaying(false)}/><button className="landscape-control" type="button" aria-label={playing?'Pausar paisagem':'Reproduzir paisagem'} onClick={()=>{setEnabled(true);setPlaying(!playing)}}>{playing?<Pause size={14}/>:<Play size={14}/>}<span>{playing?'Pausar':'Reproduzir'}</span></button></>
}
