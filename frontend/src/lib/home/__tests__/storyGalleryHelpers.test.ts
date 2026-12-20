// src/lib/home/__tests__/storyGalleryHelpers.test.ts
import { describe, expect, it } from 'vitest';
import {
  addGalleryItem,
  clearActiveGalleryItem,
  createEmptyGalleryState,
  MAX_GALLERY_ITEMS,
  parseStoredGallery,
  removeGalleryItem,
  sanitizeGalleryImageUrl,
  selectGalleryItem,
} from '../storyGalleryHelpers';

describe('storyGalleryHelpers', () => {
  it('sanitizeGalleryImageUrl aceita URLs seguras e bloqueia vetores XSS', () => {
    expect(sanitizeGalleryImageUrl('https://cdn.example.com/foto.jpg')).toBe('https://cdn.example.com/foto.jpg');
    expect(sanitizeGalleryImageUrl('http://localhost:3000/img.png')).toBe('http://localhost:3000/img.png');
    expect(sanitizeGalleryImageUrl('/images/sample.webp')).toBe('/images/sample.webp');
    expect(sanitizeGalleryImageUrl('data:image/webp;base64,AAAA')).toBe('data:image/webp;base64,AAAA');
    expect(sanitizeGalleryImageUrl('data:image/png;base64,iVBORw0KGgo=')).toBe('data:image/png;base64,iVBORw0KGgo=');

    expect(sanitizeGalleryImageUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeGalleryImageUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
    expect(sanitizeGalleryImageUrl('//evil.example.com/a.png')).toBeNull();
    expect(sanitizeGalleryImageUrl('   ')).toBeNull();
  });

  it('addGalleryItem seleciona a nova imagem, evita duplicatas e respeita o limite máximo', () => {
    let state = createEmptyGalleryState();
    for (let i = 1; i <= MAX_GALLERY_ITEMS + 2; i += 1) {
      state = addGalleryItem(state, `https://cdn.example.com/${i}.jpg`, `Foto ${i}`, `id_${i}`, 1000 + i);
    }
    expect(state.items.length).toBe(MAX_GALLERY_ITEMS);
    expect(state.activeId).toBe(`id_${MAX_GALLERY_ITEMS + 2}`);
    expect(state.items[0].id).toBe(`id_${MAX_GALLERY_ITEMS + 2}`);

    const duplicate = addGalleryItem(state, `https://cdn.example.com/${MAX_GALLERY_ITEMS}.jpg`, 'Dup', 'dup');
    expect(duplicate.items.length).toBe(MAX_GALLERY_ITEMS);
    expect(duplicate.activeId).toBe(`id_${MAX_GALLERY_ITEMS}`);
  });

  it('selectGalleryItem, removeGalleryItem e clearActiveGalleryItem mantêm estado consistente', () => {
    let state = addGalleryItem(createEmptyGalleryState(), 'https://cdn.example.com/a.jpg', 'A', 'a', 1);
    state = addGalleryItem(state, 'https://cdn.example.com/b.jpg', 'B', 'b', 2);

    state = selectGalleryItem(state, 'a');
    expect(state.activeId).toBe('a');

    state = removeGalleryItem(state, 'a');
    expect(state.items.map((i) => i.id)).toEqual(['b']);
    expect(state.activeId).toBe('b');

    state = clearActiveGalleryItem(state);
    expect(state.activeId).toBeNull();
    expect(state.items.length).toBe(1);

    state = removeGalleryItem(state, 'b');
    expect(state.items).toEqual([]);
    expect(state.activeId).toBeNull();
  });

  it('parseStoredGallery descarta JSON inválido e entradas perigosas', () => {
    expect(parseStoredGallery('{broken')).toEqual(createEmptyGalleryState());
    const raw = JSON.stringify({
      activeId: 'bad',
      items: [
        { id: 'bad', src: 'javascript:alert(1)', name: 'Malicioso' },
        { id: 'ok', src: 'https://cdn.example.com/ok.webp', name: 'Ok', addedAt: 10 },
      ],
    });
    const parsed = parseStoredGallery(raw);
    expect(parsed.items.map((i) => i.id)).toEqual(['ok']);
    expect(parsed.activeId).toBe('ok');
  });
});
