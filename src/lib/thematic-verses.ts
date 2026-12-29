// IDs conferidos nos textos importados da Bíblia Livre; nunca texto gerado por IA.
export const thematicVerses = [
  {id:28090,theme:'Esperança'}, {id:28031,theme:'Esperança'},
  {id:28849,theme:'Esperança'}, {id:15528,theme:'Esperança'},
  {id:28898,theme:'Refúgio'}, {id:29680,theme:'Refúgio'},
  {id:29118,theme:'Refúgio'}, {id:28313,theme:'Refúgio'},
  {id:29041,theme:'Fé'}, {id:14638,theme:'Fé'},
  {id:3501,theme:'Fé'}, {id:23322,theme:'Fé'},
  {id:12646,theme:'Alegria'}, {id:28386,theme:'Alegria'},
  {id:30176,theme:'Alegria'}, {id:19123,theme:'Alegria'},
] as const;

export function chooseThematicVerse(recentIds:number[], random:()=>number = Math.random) {
  const fresh=thematicVerses.filter(v=>!recentIds.includes(v.id));
  // Mesmo ao esgotar o histórico, nunca repete a última Palavra.
  const candidates=fresh.length?fresh:thematicVerses.filter(v=>v.id!==recentIds[0]);
  const selected=candidates[Math.floor(random()*candidates.length)];
  if(!selected)throw new Error('Não foi possível escolher um novo versículo.');
  return selected;
}