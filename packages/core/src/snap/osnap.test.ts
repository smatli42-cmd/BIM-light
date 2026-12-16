import { describe, expect, it } from 'vitest';
import type { Path } from '../geometry/index.ts';
import { resolveSectionSnap, type SectionSnapEdge } from '../section/snap.ts';
import type { SnapDraft } from './draft-snap.ts';
import { changeOsnap, DEFAULT_OSNAP, osnapAlias, OSNAP_MODES } from './osnap.ts';
import { resolveSnap } from './resolve.ts';

const T = 'standard ručního kreslení 2.19 / úchopy F3';
const line = (x1: number, y1: number, x2: number, y2: number): SnapDraft => {
  const seg: Path = { kind: 'line', start: { x: x1, y: y1 }, end: { x: x2, y: y2 } };
  return { ownerId: 'd', segments: [seg], points: [seg.start, seg.end], centers: [] };
};
const drafts = [line(0, 0, 1000, 0)];
const snap = (x: number, y: number, osnap?: Parameters<typeof resolveSnap>[2]['osnap']) =>
  resolveSnap([], { x, y }, { tolerance: 20, drafts, ...(osnap && { osnap }) }).snap;

describe(T, () => {
  it(`${T}: nabídka má 11 druhů jako AutoCAD, každý se zkratkou`, () => {
    expect(OSNAP_MODES.map((d) => d.alias[0])).toEqual([
      'END',
      'MID',
      'CEN',
      'QUA',
      'INT',
      'EXT',
      'PER',
      'TAN',
      'NEA',
      'INS',
      'NOD',
    ]);
  });

  it(`${T}: výchozí sada = dosavadní chování (střed čáry se nabídne)`, () => {
    expect(snap(505, 3, DEFAULT_OSNAP)?.kind).toBe('midpoint');
    expect(snap(505, 3)?.kind).toBe('midpoint');
  });

  it(`${T}: vypnutý Střed se nenabízí, bod spadne na čáru (nejbližší)`, () => {
    const off = DEFAULT_OSNAP.filter((m) => m !== 'midpoint');
    expect(snap(505, 3, off)?.kind).toBe('face');
  });

  it(`${T}: jen koncový bod (END) – u středu nic, u konce konec`, () => {
    expect(snap(505, 3, ['endpoint'])?.kind).toBe('guide'); // jen vodítko, žádný bod čáry
    expect(snap(995, 3, ['endpoint'])?.kind).toBe('endpoint');
  });

  it(`${T}: Prodloužení – bod za koncem čáry s pomocnou čárou od konce`, () => {
    const r = resolveSnap([], { x: 1300, y: 4 }, { tolerance: 20, drafts, osnap: ['extension'] });
    expect(r.snap?.kind).toBe('extension');
    expect(r.point).toEqual({ x: 1300, y: 0 });
    expect(r.guides).toEqual([
      [
        { x: 1000, y: 0 },
        { x: 1300, y: 0 },
      ],
    ]);
    expect(snap(1300, 4)?.kind).not.toBe('extension');
  });

  it(`${T}: bod vložení textu patří k INS, úchyt prvku k NOD`, () => {
    const text: SnapDraft = {
      ...line(0, 0, 0, 0),
      segments: [],
      label: 'vložný bod textu',
      mode: 'insertion',
    };
    const o = { tolerance: 20, drafts: [text] };
    expect(resolveSnap([], { x: 2, y: 2 }, { ...o, osnap: ['endpoint'] }).snap?.label).not.toBe(
      'vložný bod textu',
    );
    expect(resolveSnap([], { x: 2, y: 2 }, { ...o, osnap: ['insertion'] }).snap?.label).toBe(
      'vložný bod textu',
    );
    const grip = { tolerance: 20, points: [{ x: 50, y: 50 }] };
    expect(resolveSnap([], { x: 52, y: 50 }, { ...grip, osnap: ['endpoint'] }).snap?.label).not.toBe('úchyt');
    expect(resolveSnap([], { x: 52, y: 50 }, { ...grip, osnap: ['node'] }).snap?.label).toBe('úchyt');
  });

  it(`${T}: řez bere stejnou sadu (roh = koncový bod, střed hrany = střed)`, () => {
    const e: SectionSnapEdge = { a: { x: 0, y: 0 }, b: { x: 1000, y: 0 }, label: 'stěna', ownerId: 'w' };
    expect(resolveSectionSnap([e], { x: 505, y: 3 }, 20).label).toBe('střed hrany');
    expect(resolveSectionSnap([e], { x: 505, y: 3 }, 20, { osnap: ['endpoint'] }).snapped).toBe(false);
    expect(resolveSectionSnap([e], { x: 5, y: 3 }, 20, { osnap: ['endpoint'] }).snapped).toBe(true);
  });

  it(`${T}: jednorázové zkratky END, mid, Tan`, () => {
    expect(osnapAlias('END')).toBe('endpoint');
    expect(osnapAlias(' mid ')).toBe('midpoint');
    expect(osnapAlias('Tan')).toBe('tangent');
    expect(osnapAlias('L')).toBeNull();
  });

  it(`${T}: změna sady – vybrat vše, zrušit vše, přidat a ubrat, neznámý druh = chyba`, () => {
    expect(changeOsnap(DEFAULT_OSNAP, { preset: 'all' })).toMatchObject({ ok: true });
    expect(changeOsnap(DEFAULT_OSNAP, { preset: 'none' })).toEqual({ ok: true, modes: [] });
    expect(changeOsnap(['endpoint'], { add: ['midpoint', 'endpoint'] })).toEqual({
      ok: true,
      modes: ['endpoint', 'midpoint'],
    });
    expect(changeOsnap(DEFAULT_OSNAP, { remove: ['nearest'] })).toMatchObject({ ok: true });
    expect(changeOsnap(DEFAULT_OSNAP, { add: ['bod'] }).ok).toBe(false);
  });
});
