import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { openingName, openingsTitle } from './name.ts';

describe('připomínka uživatele 2026-11-30 (okna 4): nadpis vlastností podle výplně otvoru', () => {
  it('okno = Okno, dveře = Dveře, nika = Nika, prázdný otvor = Otvor; výběr víc = množné číslo', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(9000, 0));
    const [win] = f.run('window.place', { wallId: w, template: 'okno-2k', offset: 500 });
    const [door] = f.run('window.place', { wallId: w, template: 'dvere-1k', offset: 2600 });
    const [hole] = f.run('opening.create', { wallId: w, offset: 4500, width: 800 });
    const [niche] = f.run('opening.create', { wallId: w, offset: 6500, width: 800, kind: 'niche' });
    const o = (id: string | undefined) => f.model.openings[id!]!;
    expect(openingName(f.model, o(win))).toBe('Okno');
    expect(openingName(f.model, o(door))).toBe('Dveře');
    expect(openingName(f.model, o(hole))).toBe('Otvor');
    expect(openingName(f.model, o(niche))).toBe('Nika');
    expect(openingsTitle(f.model, [o(win)])).toBe('Okno');
    expect(openingsTitle(f.model, [o(win), o(win)])).toBe('Okna');
    expect(openingsTitle(f.model, [o(win), o(door)])).toBe('Otvory');
    // Okno odebrané z otvoru = zase Otvor.
    f.run('opening.removeFill', { openingIds: [win] });
    expect(openingName(f.model, o(win))).toBe('Otvor');
  });

  it('dotaz opening.list vrací name (AI vidí stejný název jako uživatel)', () => {
    const f = fixture();
    const w = f.line(vec(0, 0), vec(5000, 0));
    f.run('window.place', { wallId: w, template: 'dvere-1k', offset: 1000 });
    const r = f.editor.query('opening.list', {});
    if (!r.ok) throw new Error(r.error.message);
    expect((r.data as { name: string }[]).map((x) => x.name)).toEqual(['Dveře']);
  });
});
