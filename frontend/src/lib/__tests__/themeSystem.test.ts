// src/lib/__tests__/themeSystem.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const GLOBALS_CSS_PATH = path.resolve(__dirname, '../../app/globals.css');

describe('Sistema triplo de temas (Light | Dark | Veronna)', () => {
  const css = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8');

  it('declara @custom-variant dark vinculado às classes e atributos de dark e veronna', () => {
    const match = css.match(/@custom-variant\s+dark\s+\(([^;]+)\);/);
    expect(match).not.toBeNull();
    const selector = match?.[1] || '';
    expect(selector).toContain('.dark');
    expect(selector).toContain('[data-theme="dark"]');
    expect(selector).toContain('.theme-veronna');
    expect(selector).toContain('[data-theme="veronna"]');
  });

  it('redefine --color-glass-specular explicitamente nos 3 temas', () => {
    const specularMatches = css.match(/--color-glass-specular\s*:/g) || [];
    // @theme base + light + dark + veronna
    expect(specularMatches.length).toBeGreaterThanOrEqual(4);
  });

  it('evita cores fixas escuras em .font-awesome .italic e .micro-title', () => {
    const italicBlock = css.match(/\.font-awesome\s+\.italic\s*\{[^}]+\}/)?.[0] || '';
    expect(italicBlock).toContain('var(--tess-bordo)');
    expect(italicBlock).not.toContain('var(--color-veronna-bordo)');

    const microBlock = css.match(/\.micro-title\s*\{[^}]+\}/)?.[0] || '';
    expect(microBlock).toContain('var(--tess-accent-text)');
    expect(microBlock).not.toContain('var(--color-veronna-navy)');
  });

  it('protege <option> nativo e aplica adaptador legado respeitando data-theme-lock', () => {
    expect(css).toContain('option {');
    expect(css).toContain('data-theme-lock');
  });
});
