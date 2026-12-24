import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Bell, Moon, Sun, UserRound, Trash2, Plus, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { settingsData, saveSettings, saveReminder, deleteReminder, deleteAccount } from '@/lib/data.functions';
import { useRefugio, PrivateEmpty } from '@/components/refugio-shell';
import { supabase } from '@/integrations/supabase/client';

export const Route = createFileRoute('/ajustes')({
  head: () => ({ meta: [{ title: 'Ajustes | Refúgio' }, { name: 'description', content: 'Gerencie seu perfil, aparência e lembretes.' }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user, consented } = useRefugio();
  return <main className="page">
    <h1 className="section-title">Seu espaço, do seu jeito</h1>
    <p className="subtext">Cuide das suas preferências e do seu momento com Deus.</p>
    {user && consented ? <SettingsWorkspace /> : <PrivateEmpty title="Entre para acessar seus ajustes" description="Seu perfil, preferências e lembretes ficam protegidos na sua conta." />}
  </main>;
}

function SettingsWorkspace() {
  const { user, dark, setDark } = useRefugio();
  const qc = useQueryClient();
  const getSettings = useServerFn(settingsData);
  const save = useServerFn(saveSettings);
  const addReminder = useServerFn(saveReminder);
  const removeReminder = useServerFn(deleteReminder);
  const removeAccount = useServerFn(deleteAccount);
  const { data, isLoading } = useQuery({ queryKey: ['settings'], queryFn: () => getSettings() });
  const [name,setName]=useState('');
  const [time,setTime]=useState('08:00');
  const [message,setMessage]=useState('É hora de conversar com Deus.');
  const [days,setDays]=useState([0,1,2,3,4,5,6]);
  const [confirmDelete,setConfirmDelete]=useState(false);
  const [deleteText,setDeleteText]=useState('');
  useEffect(()=>{if(data?.profile){setName(data.profile.display_name??'');setDark(data.profile.theme==='dark');}},[data?.profile]);
  const profileMutation=useMutation({mutationFn:save,onSuccess:()=>{qc.invalidateQueries({queryKey:['settings']});toast.success('Perfil atualizado.');},onError:()=>toast.error('Não foi possível salvar seu perfil.')});
  const reminderMutation=useMutation({mutationFn:addReminder,onSuccess:()=>{qc.invalidateQueries({queryKey:['settings']});toast.success('Lembrete salvo.');},onError:()=>toast.error('Não foi possível salvar o lembrete.')});
  const deleteReminderMutation=useMutation({mutationFn:removeReminder,onSuccess:()=>qc.invalidateQueries({queryKey:['settings']}),onError:()=>toast.error('Não foi possível remover o lembrete.')});
  const accountMutation=useMutation({mutationFn:removeAccount,onSuccess:async()=>{await supabase.auth.signOut();toast.success('Conta excluída.');},onError:()=>toast.error('Não foi possível excluir a conta. Tente novamente.')});
  function toggleDay(day:number){setDays(old=>old.includes(day)?old.filter(d=>d!==day):[...old,day].sort());}
  if(isLoading)return <p>Carregando seus ajustes…</p>;
  return <div className="content-stack">
    <section className="panel">
      <h2 className="flex items-center gap-2"><UserRound size={18}/> Perfil</h2>
      <p className="subtext">{user?.email}</p>
      <label className="field-label mt-4">Como podemos chamar você?<input className="text-field mt-2" maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="Seu nome"/></label>
      <button className="primary-button mt-4" disabled={profileMutation.isPending} onClick={()=>profileMutation.mutate({data:{display_name:name,theme:dark?'dark':'light'}})}>Salvar perfil</button>
    </section>
    <section className="panel">
      <h2 className="flex items-center gap-2"><Moon size={18}/> Aparência</h2>
      <p className="subtext">Escolha a aparência mais confortável para sua leitura.</p>
      <div className="actions mt-4"><button className={`secondary-button ${!dark?'ring-2 ring-primary':''}`} onClick={()=>{setDark(false);profileMutation.mutate({data:{display_name:name,theme:'light'}});}}><Sun size={16}/> Claro</button><button className={`secondary-button ${dark?'ring-2 ring-primary':''}`} onClick={()=>{setDark(true);profileMutation.mutate({data:{display_name:name,theme:'dark'}});}}><Moon size={16}/> Escuro</button></div>
    </section>
    <section className="panel">
      <h2 className="flex items-center gap-2"><Bell size={18}/> Alertas de oração</h2>
      <p className="subtext">Cadastre os horários em que deseja ser lembrado de fazer uma pausa e orar. Os horários seguem o relógio local deste dispositivo.</p>
      <label className="field-label mt-4">Horário<input className="text-field mt-2" type="time" value={time} onChange={e=>setTime(e.target.value)}/></label>
      <label className="field-label mt-4">Mensagem<input className="text-field mt-2" maxLength={200} value={message} onChange={e=>setMessage(e.target.value)}/></label>
      <div className="mt-4"><span className="field-label">Repetir</span><div className="flex flex-wrap gap-2 mt-2">{['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map((d,i)=><button type="button" key={d} aria-pressed={days.includes(i)} onClick={()=>toggleDay(i)} className={`secondary-button ${days.includes(i)?'ring-2 ring-primary':''}`}>{d}</button>)}</div></div>
      <button className="primary-button mt-4" disabled={!days.length||reminderMutation.isPending} onClick={()=>reminderMutation.mutate({data:{time,days,message}})}>{reminderMutation.isPending?<LoaderCircle className="loader" size={16}/>:<Plus size={16}/>} Adicionar lembrete</button>
      <div className="content-stack mt-5">{(data?.reminders??[]).map((r:any)=><div className="flex items-center justify-between gap-3 border-b border-border py-3" key={r.id}><div><strong>{r.time}</strong><p className="subtext">{r.message} · {r.days.map((d:number)=>['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'][d]).join(', ')}</p></div><button className="icon-button" aria-label="Remover lembrete" onClick={()=>deleteReminderMutation.mutate({data:r.id})}><Trash2 size={16}/></button></div>)}</div>
      <p className="quiet-note mt-3">Os lembretes ficam salvos na sua conta. A entrega por notificação push depende da ativação do serviço de notificações no servidor.</p>
    </section>
    <section className="panel">
      <h2 className="flex items-center gap-2 text-destructive"><Trash2 size={18}/> Exclusão de conta</h2>
      <p className="subtext">A exclusão é permanente e remove seu perfil, diário, imagens e lembretes associados.</p>
      {!confirmDelete?<button className="secondary-button mt-4" onClick={()=>setConfirmDelete(true)}>Excluir minha conta</button>:<div className="content-stack mt-4"><p className="text-sm">Para confirmar, digite EXCLUIR abaixo.</p><input className="text-field" value={deleteText} onChange={e=>setDeleteText(e.target.value)} placeholder="EXCLUIR"/><div className="actions"><button className="secondary-button" onClick={()=>{setConfirmDelete(false);setDeleteText('');}}>Cancelar</button><button className="primary-button" disabled={deleteText!=='EXCLUIR'||accountMutation.isPending} onClick={()=>accountMutation.mutate({data:'EXCLUIR'})}>{accountMutation.isPending?<LoaderCircle className="loader" size={16}/>:null} Confirmar exclusão</button></div></div>}
    </section>
  </div>;
}
