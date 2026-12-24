import { describe, expect, it } from 'vitest';
import { bibleBooks } from '@/lib/bible';

describe('Bíblia Livre canon', () => {
  it('contains all 66 unique books in canonical order', () => {
    expect(bibleBooks).toHaveLength(66);
    expect(new Set(bibleBooks).size).toBe(66);
    expect(bibleBooks[0]).toBe('Gênesis');
    expect(bibleBooks[38]).toBe('Malaquias');
    expect(bibleBooks[39]).toBe('Mateus');
    expect(bibleBooks[65]).toBe('Apocalipse');
  });
});
