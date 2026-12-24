import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Share2, ImagePlus, LoaderCircle, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { chapterData, imagesData, verseData } from '@/lib/data.functions';
import { createVerseImage } from '@/lib/refugio.functions';
import { useRefugio, PrivateEmpty } from '@/components/refugio-shell';

const books = ['Gênesis','Êxodo','Levítico','Números','Deuteronômio','Josué','Juízes','Rute','1 Samuel','2 Samuel','1 Reis','2 Reis','1 Crônicas','2 Crônicas','Esdras','Neemias','Ester','Jó','Salmos','Provérbios','Eclesiastes','Cantares','Isaías','Jeremias','Lamentações','Ezequiel','Daniel','Oseias','Joel','Amós','Obadias','Jonas','Miqueias','Naum','Habacuque','Sofonias','Ageu','Zacarias','Malaquias','Mateus','Marcos','Lucas','João','Atos','Romanos','1 Coríntios','2 Coríntios','Gálatas','Efésios','Filipenses','Colossenses','1 Tessalonicenses','2 Tessalonicenses','1 Timóteo','2 Timóteo','Tito','Filemom','Hebreus','Tiago','1 Pedro','2 Pedro','1 João','2 João','3 João','Judas','Apocalipse'];

export const Route = createFileRoute('/imagens')({
  validateSearch: (search: Record<string, unknown>) => ({ verse: typeof search['verse'] === 'number' ? search['verse'] : undefined }),
  head: () => ({ meta: [{ title: 'Imagens com versículos | Refúgio' }, { name: 'description', content: 'Crie, baixe e compartilhe imagens com a Palavra de Deus.' }] }),
  component: ImagesPage,
});

function ImagesPage() {
  const { user, consented } = useRefugio();
  return <main className="page">
    <h1 className="section-title">A Palavra para guardar</h1>
    <p className="subtext">Transforme um versículo em uma imagem para levar com você.</p>
    {user && consented ? <ImagesWorkspace /> : <PrivateEmpty title="Suas imagens ficam guardadas aqui" description="Entre na sua conta para criar e acessar suas imagens com versículos." />}
  </main>;
}

function ImagesWorkspace() {
  const search = Route.useSearch();
  const [book, setBook] = useState('Salmos');
  const [chapter, setChapter] = useState(46);
  const [verseId, setVerseId] = useState<number | null>(search.verse ?? null);
  const [style, setStyle] = useState<'natureza'|'aquarela'|'minimalista'>('natureza');
  const [format, setFormat] = useState<'1:1'|'9:16'>('9:16');
  const qc = useQueryClient();
  const getVerse = useServerFn(verseData);
  const getChapter = useServerFn(chapterData);
  const generate = useServerFn(createVerseImage);
  const list = useServerFn(imagesData);
  const { data: verses = [], refetch: loadChapter, isFetching } = useQuery({ queryKey: ['image-chapter', book, chapter], queryFn: () => getChapter({ data: { book, chapter } }), enabled: false });
  const { data: selectedVerse } = useQuery({ queryKey: ['image-verse', verseId], queryFn: () => getVerse({ data: verseId! }), enabled: !!verseId });
  const { data: saved = [] } = useQuery({ queryKey: ['verse-images'], queryFn: () => list() });
  const mutation = useMutation({
    mutationFn: generate,
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['verse-images'] }); toast.success('Sua imagem foi criada.'); },
    onError: () => toast.error('Não foi possível criar a imagem. Tente novamente.'),
  });
  async function findVerses() {
    if (!Number.isInteger(chapter) || chapter < 1 || chapter > 150) { toast.error('Informe um capítulo válido.'); return; }
    const result = await loadChapter();
    const firstVerse = result.data?.[0];
    if (firstVerse) setVerseId(firstVerse.id);
    else toast.error('Não encontramos esse capítulo no banco de dados.');
  }
  return <div className="content-stack">
    <section className="panel">
      <h2 className="flex items-center gap-2"><BookOpen size={18}/> Escolha uma passagem</h2>
      <div className="grid gap-3 sm:grid-cols-[1fr_110px_auto]">
        <label className="field-label">Livro<select className="text-field mt-2" value={book} onChange={e=>{setBook(e.target.value);setChapter(1);setVerseId(null);}}>{books.map(b=><option key={b}>{b}</option>)}</select></label>
        <label className="field-label">Capítulo<input className="text-field mt-2" type="number" min={1} max={150} value={chapter} onChange={e=>setChapter(Number(e.target.value))}/></label>
        <button className="secondary-button self-end" onClick={findVerses} disabled={isFetching}>{isFetching?<LoaderCircle className="loader" size={16}/>:null} Buscar</button>
      </div>
      {verses.length>0&&<label className="field-label mt-4">Versículo<select className="text-field mt-2" value={verseId??''} onChange={e=>setVerseId(Number(e.target.value))}>{verses.map(v=><option key={v.id} value={v.id}>{v.verse}. {v.text.slice(0,95)}</option>)}</select></label>}
      {selectedVerse&&<div className="verse-box mt-4">“{selectedVerse.text}”<div className="subtext">{selectedVerse.book} {selectedVerse.chapter}:{selectedVerse.verse} · BLIVRE</div></div>}
      <div className="grid gap-3 sm:grid-cols-2 mt-4">
        <label className="field-label">Estilo<select className="text-field mt-2" value={style} onChange={e=>setStyle(e.target.value as typeof style)}><option value="natureza">Natureza</option><option value="aquarela">Aquarela</option><option value="minimalista">Minimalista</option></select></label>
        <label className="field-label">Formato<select className="text-field mt-2" value={format} onChange={e=>setFormat(e.target.value as typeof format)}><option value="9:16">Stories · 9:16</option><option value="1:1">Quadrado · 1:1</option></select></label>
      </div>
      <button className="primary-button mt-4" disabled={!verseId||mutation.isPending} onClick={()=>mutation.mutate({data:{verse_id:verseId!,style,format}})}>{mutation.isPending?<LoaderCircle className="loader" size={17}/>:<ImagePlus size={17}/>} Criar imagem com este versículo</button>
    </section>
    {saved.length>0&&<section className="content-stack"><h2>Suas imagens recentes</h2>{saved.map((item:any)=><VerseImage key={item.id} item={item}/>)}</section>}
  </div>;
}

function VerseImage({item}:{item:any}) {
  const verse=item.bible_verses;
  async function exportImage(share:boolean) {
    if(!verse) return;
    try {
      const image = new Image();
      image.src = item.background;
      await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(new Error('Imagem indisponível'));});
      const canvas=document.createElement('canvas');
      const width=item.format==='1:1'?1080:1080, height=item.format==='1:1'?1080:1920;
      canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas indisponível');
      ctx.drawImage(image,0,0,width,height);
      ctx.fillStyle='rgba(24,36,31,.34)';ctx.fillRect(0,0,width,height);
      const maxWidth=width*.78;let fontSize=item.format==='1:1'?54:62;
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=12;
      const wrap=(text:string,size:number)=>{ctx.font=`500 ${size}px Georgia, serif`;const words=text.split(/\s+/);const lines:string[]=[];let line='';for(const word of words){const next=line?line+' '+word:word;if(ctx.measureText(next).width>maxWidth&&line){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);return lines;};
      let lines=wrap(verse.text,fontSize);while(lines.length*fontSize*1.35>height*.48&&fontSize>30){fontSize-=2;lines=wrap(verse.text,fontSize);}
      const ref=`${verse.book} ${verse.chapter}:${verse.verse}`;const blockHeight=lines.length*fontSize*1.35+100;let y=(height-blockHeight)/2;
      for(const line of lines){ctx.font=`500 ${fontSize}px Georgia, serif`;ctx.fillText(line,width/2,y,maxWidth);y+=fontSize*1.35;}
      ctx.shadowBlur=0;ctx.font='600 30px Arial, sans-serif';ctx.fillText(ref,width/2,y+38,maxWidth);ctx.font='22px Arial, sans-serif';ctx.fillText('BÍBLIA LIVRE · REFÚGIO',width/2,y+82,maxWidth);
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Falha ao gerar arquivo')),'image/png'));
      const file=new File([blob],`refugio-${verse.book.toLowerCase().replace(/\s+/g,'-')}-${verse.chapter}-${verse.verse}.png`,{type:'image/png'});
      if(share&&navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:'Um versículo para você'});}
      else if(share&&navigator.share){await navigator.share({title:'Um versículo para você',text:`${verse.text} — ${ref}`});}
      else {const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=file.name;a.click();URL.revokeObjectURL(url);}
    } catch(e) { if(e instanceof Error&&e.name==='AbortError')return;toast.error('Não foi possível preparar a imagem.'); }
  }
  return <article className="panel">
    <div className="relative overflow-hidden rounded-2xl" style={{aspectRatio:item.format==='1:1'?'1 / 1':'9 / 16',maxHeight:520,backgroundImage:`linear-gradient(rgba(20,32,27,.32),rgba(20,32,27,.32)),url(${item.background})`,backgroundSize:'cover',backgroundPosition:'center',display:'grid',placeItems:'center',padding:'12%'}}>
      <div className="text-center text-white drop-shadow-lg"><p className="serif text-2xl sm:text-3xl leading-relaxed">“{verse?.text}”</p><p className="mt-6 text-sm tracking-wide">{verse?.book} {verse?.chapter}:{verse?.verse}</p><p className="mt-2 text-xs tracking-[.2em]">BÍBLIA LIVRE · REFÚGIO</p></div>
    </div>
    <div className="actions mt-4"><button className="secondary-button" onClick={()=>exportImage(false)}><Download size={16}/> Baixar imagem</button><button className="secondary-button" onClick={()=>exportImage(true)}><Share2 size={16}/> Compartilhar</button></div>
  </article>;
}
