import { describe, expect, it } from 'vitest';
import { must, start } from '../ai/scenario-helpers.ts';

interface Row {
  id: string;
  role: string;
  roleName: string;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
  startCut: { kind: string; elementId?: string };
  endCut: { kind: string; elementId?: string };
}
interface End {
  point: { x: number; y: number; z: number };
}

/** Sedlová střecha 10 × 8 m, 45°, ref. čára 600 nad podlažím; krov předvolbou stojaté stolice se 2 vaznicemi. */
function krov(extra: Record<string, unknown> = {}) {
  const c = start();
  const typeId = must(
    c.ai.call<{ id: string; name: string }[]>('roofType.list').find((t) => t.name.startsWith('Šikmá')),
  ).id;
  const [roofId] = c.ai.call<string[]>('roof.create', {
    storeyId: c.storeyId,
    typeId,
    rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
    shape: 'gable',
    slope: 45,
    refOffset: 600,
  });
  c.ai.call('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 4000, ...extra });
  const rows = (role: string) => c.ai.call<Row[]>('beam.list', {}).filter((b) => b.role === role);
  const top = (id: string) => must(c.ai.call<End[]>('beam.ends', { beamId: id })[1]).point.z;
  return { ...c, roofId: must(roofId), rows, top };
}

describe('pokyn uživatele 2026-11-29 / schéma krovu: stojatá stolice se 2 vaznicemi (prvky 1–7)', () => {
  it('schéma krovu: pozednice, krokve, 2 vaznice, sloupky, vzpěry, dolní i horní kleštiny a hambalek', () => {
    const k = krov();
    const count = (r: string) => k.rows(r).length;
    expect(count('wallplate')).toBe(2);
    expect(count('rafter')).toBeGreaterThan(10);
    expect(count('purlin')).toBe(2);
    // 10 m ve vazbách nejvýš po 4 m → 3 pole, 2 plné vazby; v každé 2 sloupky, 2 vzpěry, hambalek.
    expect(count('post')).toBe(4);
    expect(count('strut')).toBe(4);
    expect(count('collarBeam')).toBe(2);
    // Kleštiny: dolní párové u každého sloupku (2 × 2) a horní párové (2) v každé vazbě.
    expect(count('collar')).toBe(12);
    expect(k.rows('collarBeam')[0]?.roleName).toBe('Hambalek');
    expect(k.rows('strut')[0]?.roleName).toBe('Vzpěra');
  });

  it('schéma krovu: sloupek je připojený k vaznici, vzpěra ke sloupku, hambalek ke sloupkům', () => {
    const k = krov();
    const purlins = k.rows('purlin').map((p) => p.id);
    const posts = k.rows('post');
    expect(posts.every((p) => purlins.includes(p.endCut.elementId ?? ''))).toBe(true);
    const postIds = posts.map((p) => p.id);
    expect(k.rows('strut').every((s) => postIds.includes(s.startCut.elementId ?? ''))).toBe(true);
    const hb = must(k.rows('collarBeam')[0]);
    expect([hb.startCut.elementId, hb.endCut.elementId].every((id) => postIds.includes(id ?? ''))).toBe(true);
    // Horní líc vaznic ve výšce 55 % ref. čára → hřeben: 600 + 0,55 × 4000 = 2800; sloupek k jejich spodnímu líci.
    expect(must(k.rows('purlin')[0]).start.z).toBe(2800);
    expect(Math.round(k.top(must(posts[0]).id))).toBe(2600);
  });

  it('schéma krovu: změna výšky vaznic přes nastavení přepočítá sloupky; bez předvolby se plné vazby netvoří', () => {
    const k = krov();
    k.ai.call('roofFrame.update', { roofId: k.roofId, purlinHeight: 3000 });
    expect(Math.round(k.top(must(k.rows('post')[0]).id))).toBe(2800);
    k.ai.call('roofFrame.update', { roofId: k.roofId, trusses: false });
    expect([k.rows('post').length, k.rows('strut').length, k.rows('collarBeam').length]).toEqual([0, 0, 0]);
  });
});

describe('pokyn uživatele 2026-11-30 / pásek: pásky v plných vazbách generátoru', () => {
  interface Placed extends Row {
    place: { kind: string; footHeight?: number; angle?: number; postId?: string } | null;
  }
  const braces = (k: ReturnType<typeof krov>) =>
    k.ai.call<Placed[]>('beam.list', {}).filter((b) => b.role === 'brace');

  it('pokyn uživatele 2026-11-30 / pásek: předvolba stojaté stolice dá u každého sloupku 2 pásky zadané výškou napojení a úhlem', () => {
    const k = krov();
    const posts = k.rows('post').map((p) => p.id);
    const purlins = k.rows('purlin').map((p) => p.id);
    const bs = braces(k);
    expect(bs).toHaveLength(2 * posts.length);
    expect(bs.every((b) => posts.includes(b.startCut.elementId ?? ''))).toBe(true);
    expect(bs.every((b) => purlins.includes(b.endCut.elementId ?? ''))).toBe(true);
    expect(bs.every((b) => b.place?.footHeight === 1800 && b.place.angle === 45)).toBe(true);
  });

  it('pokyn uživatele 2026-11-30 / pásek: výška a úhel pásků z nastavení krovu, vypnutí pásky zruší', () => {
    const k = krov({ braceHeight: 1500, braceAngle: 50 });
    expect(braces(k).every((b) => b.place?.footHeight === 1500 && b.place.angle === 50)).toBe(true);
    // Výška nad vaznicí → pásek by vaznici nezasáhl, generátor ho vynechá.
    k.ai.call('roofFrame.update', { roofId: k.roofId, braceHeight: 2600 });
    expect(braces(k)).toHaveLength(0);
    k.ai.call('roofFrame.update', { roofId: k.roofId, braceHeight: 1800, braces: false });
    expect(braces(k)).toHaveLength(0);
  });
});
