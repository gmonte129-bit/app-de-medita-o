#!/usr/bin/env node
/**
 * Imports the official Bíblia Livre (BLIVRE) Textus Receptus source.
 * Source: blivre/BibliaLivre, textos/f4/tr, pinned to a reviewed commit.
 * Run with --apply and SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY to write to Supabase.
 * Without --apply, the script only downloads, parses and validates the source.
 */
import process from 'node:process';

const SOURCE_COMMIT = 'a315a15e9f4d01883b62206fe441d57762f126b3';
const SOURCE_BASE = `https://raw.githubusercontent.com/blivre/BibliaLivre/${SOURCE_COMMIT}/textos/f4/tr`;
const BOOK_FILES = [
  'gen','exod','lev','num','deut','jos','juiz','rute','1sa','2sa','1rs','2rs',
  '1crn','2crn','esd','nee','est','jo','sal','prov','ecl','cant','isa','jer',
  'lam','eze','dan','ose','joel','amos','oba','jon','miq','naum','hab','sof',
  'ageu','zac','mal','mat','mar','luc','joao','atos','rom','1cor','2cor','gal',
  'efes','fil','col','1tes','2tes','1tim','2tim','tito','flm','heb','tiag',
  '1ped','2ped','1joao','2joao','3joao','jud','apo',
];

function stripSourceMarkup(value) {
  return value
    .replace(/\\fn[\s\S]*?\\\*fn/g, ' ')
    .replace(/\\psalm-title[\s\S]*?\\\*psalm-title/g, ' ')
    .replace(/\\\*[A-Za-z][A-Za-z0-9-]*/g, ' ')
    .replace(/\\[A-Za-z][A-Za-z0-9-]*/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseBook(source, file) {
  const nameMatch = /\\name-short\s*([\s\S]*?)\\\*name-short/.exec(source);
  if (!nameMatch?.[1]) throw new Error('Nome do livro ausente em ' + file);
  const book = nameMatch[1].trim().replace(/\s+/g, ' ');
  const verses = [];
  const pattern = /\\v\s+[A-Za-z0-9]+\.(\d+)\.(\d+)\s*([\s\S]*?)(?=\\v\s+[A-Za-z0-9]+\.\d+\.\d+|$)/g;
  for (const match of source.matchAll(pattern)) {
    const chapter = Number(match[1]);
    const verse = Number(match[2]);
    const text = stripSourceMarkup(match[3]);
    if (chapter > 0 && verse > 0 && text) verses.push({ book, chapter, verse, text });
  }
  if (!verses.length) throw new Error('Nenhum versículo reconhecido em ' + file);
  return verses;
}

async function fetchBook(file) {
  const response = await fetch(`${SOURCE_BASE}/${file}.txt`, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Falha ao baixar ${file}.txt: HTTP ${response.status}`);
  return parseBook(await response.text(), file);
}

async function fetchSource() {
  const result = [];
  for (let index = 0; index < BOOK_FILES.length; index += 6) {
    const batch = await Promise.all(BOOK_FILES.slice(index, index + 6).map(fetchBook));
    result.push(...batch.flat());
  }
  const books = new Set(result.map((verse) => verse.book));
  const references = new Set(result.map((verse) => `${verse.book}|${verse.chapter}|${verse.verse}`));
  if (books.size !== 66) throw new Error(`Fonte incompleta: ${books.size} livros encontrados, esperado 66.`);
  if (result.length < 30_000) throw new Error(`Fonte incompleta: ${result.length} versículos encontrados.`);
  if (references.size !== result.length) throw new Error('A fonte contém referências duplicadas.');
  return { verses: result, books: [...books].sort(), count: result.length };
}

function supabaseAuthHeaders(key) {
  const headers = { apikey: key };
  if (!key.startsWith('sb_secret_') && !key.startsWith('sb_publishable_')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

async function importToSupabase(verses) {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente de execução.');

  const before = await inspectDatabase(url, key, verses);
  if (before.complete) {
    console.log('O banco já contém a Bíblia Livre completa e idêntica à fonte oficial. Nenhuma linha foi alterada.');
    return;
  }
  console.log(`Banco incompleto: ${before.missingBooks.length} livros ausentes, ${before.missingVerses} versículos ausentes e ${before.mismatches} textos divergentes. Iniciando importação idempotente.`);

  for (let offset = 0; offset < verses.length; offset += 500) {
    const batch = verses.slice(offset, offset + 500);
    const response = await fetch(`${url}/rest/v1/bible_verses?on_conflict=book,chapter,verse`, {
      method: 'POST',
      headers: {
        ...supabaseAuthHeaders(key),
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(batch),
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 500);
      throw new Error(`Supabase recusou o lote ${offset}–${offset + batch.length}: HTTP ${response.status} ${detail}`);
    }
    console.log(`Importados/verificados ${Math.min(offset + batch.length, verses.length)} de ${verses.length} versículos`);
  }

  const after = await inspectDatabase(url, key, verses);
  if (!after.complete) {
    throw new Error(`Importação incompleta: ${after.missingBooks.length} livros ausentes, ${after.missingVerses} versículos ausentes e ${after.mismatches} textos divergentes.`);
  }
  console.log(`Banco verificado: os ${verses.length} versículos dos 66 livros estão presentes e correspondem exatamente à fonte oficial (${after.total} linhas no total).`);
}

async function inspectDatabase(url, key, sourceVerses) {
  const expected = new Map(sourceVerses.map((verse) => [
    `${verse.book}|${verse.chapter}|${verse.verse}`,
    verse.text,
  ]));
  const books = new Set();
  const found = new Set();
  let mismatches = 0;
  let total = 0;
  for (let offset = 0; offset < 100_000; offset += 1000) {
    const response = await fetch(`${url}/rest/v1/bible_verses?select=book,chapter,verse,text&order=book.asc,chapter.asc,verse.asc`, {
      headers: { ...supabaseAuthHeaders(key), Range: `${offset}-${offset + 999}`, 'Range-Unit': 'items' },
    });
    if (!response.ok) throw new Error(`Falha ao verificar banco: HTTP ${response.status}`);
    const rows = await response.json();
    total += rows.length;
    for (const row of rows) {
      books.add(row.book);
      const reference = `${row.book}|${row.chapter}|${row.verse}`;
      if (expected.has(reference)) {
        found.add(reference);
        if (row.text !== expected.get(reference)) mismatches += 1;
      }
    }
    if (rows.length < 1000) break;
  }
  const expectedBooks = new Set(sourceVerses.map((verse) => verse.book));
  const missingBooks = [...expectedBooks].filter((book) => !books.has(book));
  const missingVerses = expected.size - found.size;
  return {
    complete: missingBooks.length === 0 && missingVerses === 0 && mismatches === 0,
    missingBooks,
    missingVerses,
    mismatches,
    total,
  };
}
const { verses, books, count } = await fetchSource();
console.log(`Fonte oficial BLIVRE validada: ${books.length} livros, ${count} versículos. Commit ${SOURCE_COMMIT}.`);
if (process.argv.includes('--apply')) await importToSupabase(verses);
else if (process.argv.includes('--check-db')) {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY para consultar o banco.');
  const state = await inspectDatabase(url, key, verses);
  console.log(state.complete
    ? 'Banco completo: todas as referências e textos correspondem à fonte oficial.'
    : `Banco incompleto: ${state.missingBooks.length} livros ausentes, ${state.missingVerses} versículos ausentes e ${state.mismatches} textos divergentes. Nenhuma linha foi alterada.`);
  if (!state.complete && process.argv.includes('--require-complete')) {
    throw new Error('A publicação foi bloqueada porque a Bíblia Livre ainda não está completa no banco.');
  }
}
else console.log('Modo de validação da fonte: nada foi gravado. Use --check-db para consultar o banco ou --apply para importar apenas se necessário.');
