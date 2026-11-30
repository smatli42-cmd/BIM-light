import { describe, expect, it } from 'vitest';
import { allBeams } from '../beam/queries.ts';
import { sequentialIds } from '../ids/index.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { sectionContent } from '../section/content.ts';
import { beamEnds } from '../commands/beam/join.ts';
import { buildSample, findSample } from './index.ts';

const build = (key: string) => {
  const s = findSample(key);
  if (!s) throw new Error(`Chybí ukázka ${key}`);
  return buildSample(s, sequentialIds());
};
const count = <T>(xs: readonly T[], f: (x: T) => boolean) => xs.filter(f).length;

describe('pokyn uživatele 2026-11-26: scéna Krov S4a (stávající krov se stojatou stolicí)', () => {
  it('krov S4a: plné vazby po 3 m, krokve po 1 m, vše stávající', () => {
    const m = build('krov');
    const beams = allBeams(m);
    expect(beams.every((b) => b.status === 'existing')).toBe(true);
    expect(count(beams, (b) => b.role === 'wallplate')).toBe(2);
    expect(count(beams, (b) => b.role === 'purlin')).toBe(2);
    expect(count(beams, (b) => b.role === 'post')).toBe(6);
    expect(count(beams, (b) => b.role === 'brace')).toBe(12);
    expect(count(beams, (b) => b.role === 'collar')).toBe(6);
    expect(count(beams, (b) => b.role === 'rafter')).toBe(20);
  });

  it('rozhodnutí 19: Řez A plnou vazbou – sloupky, vaznice a krokev proříznuté, kleština za řezem', () => {
    const m = build('krov');
    const sec = Object.values(m.sections).find((x) => x.kind === 'section');
    if (!sec) throw new Error('chybí řez');
    const c = sectionContent(m, sec);
    const role = (id: string) => allBeams(m).find((b) => b.id === id)?.role;
    const cut = c.cut.filter((r) => r.category === 'beam').map((r) => role(r.elementId));
    expect(cut.filter((r) => r === 'post')).toHaveLength(2);
    expect(cut.filter((r) => r === 'purlin')).toHaveLength(2);
    expect(cut.filter((r) => r === 'wallplate')).toHaveLength(2);
    expect(cut).toContain('rafter');
    const seen = c.seen.filter((r) => r.category === 'beam').map((r) => role(r.elementId));
    expect(seen).toContain('collar');
    // Vaznice leží pod krokvemi: horní líc v ref. rovině (sklon 45°, y = 2000 → 800 + 2000).
    const purlin = c.cut.find((r) => role(r.elementId) === 'purlin');
    expect(purlin?.top).toBe(2800);
    expect(purlin && purlin.top - purlin.bottom).toBe(200);
  });

  it('základ 8: výkaz trámů po rolích – počet, délka a objem', () => {
    const m = build('krov');
    const def = m.schedules['schedule-beams'];
    if (!def) throw new Error('chybí výkaz trámů');
    const t = computeSchedule(m, def);
    const rafters = t.rows.find((r) => r.cells['role'] === 'Krokev')?.cells;
    expect(rafters?.['count']).toBe(20);
    expect(rafters?.['type']).toBe('80/160 C24');
    expect(Number(rafters?.['volume'])).toBeGreaterThan(0.5);
  });

  it('ukázkový dům / pokyn uživatele 2026-11-29 (schéma krovu): krov 2.NP z generátoru – 2 vaznice na sloupcích, vzpěry, kleštiny, hambalek, nárožní krokve, pozednice', () => {
    const m = build('dum');
    const beams = allBeams(m);
    // Krov hlavní střechy a krov střechy vikýře (prvky stavby 15, vikýř v domě od 2026-11-30).
    expect(Object.keys(m.roofFrames)).toHaveLength(2);
    // Výměna mezi krokvemi (K3) je ruční prvek, výměny u vikýře a ostatní trámy z generátoru.
    expect(count(beams, (b) => b.role === 'trimmer' && !b.generator)).toBe(1);
    expect(count(beams, (b) => b.role === 'trimmer' && !!b.generator)).toBe(2);
    const gen = beams.filter((b) => b.role !== 'trimmer' || !!b.generator);
    expect(gen.every((b) => b.generator && !b.generator.locked)).toBe(true);
    expect(count(beams, (b) => b.role === 'purlin')).toBe(2);
    const posts = count(beams, (b) => b.role === 'post');
    expect(posts).toBeGreaterThanOrEqual(2);
    expect(count(beams, (b) => b.role === 'strut')).toBe(posts);
    expect(count(beams, (b) => b.role === 'collarBeam')).toBe(posts / 2);
    expect(count(beams, (b) => b.role === 'collar')).toBe(posts * 2 + posts);
    expect(count(beams, (b) => b.role === 'hip')).toBe(4);
    expect(count(beams, (b) => b.role === 'wallplate')).toBe(4);
    expect(count(beams, (b) => b.role === 'rafter')).toBeGreaterThan(30);
    expect(count(beams, (b) => b.endCut?.kind === 'element')).toBeGreaterThan(8);
  });

  it('scéna krov-generator: tři krovy, stávající stav, jedna zamčená krokev', () => {
    const m = build('krov-generator');
    const beams = allBeams(m);
    expect(Object.keys(m.roofFrames)).toHaveLength(3);
    expect(count(beams, (b) => !!b.generator?.locked)).toBe(1);
    expect(count(beams, (b) => b.role === 'valley')).toBe(1);
    expect(count(beams, (b) => b.status === 'existing' && b.role === 'collar')).toBeGreaterThan(10);
  });

  it('požadavek uživatele 2026-11-28: konce navázané – krokve na okapu a hřebeni, sloupky ke stropu a vaznici', () => {
    const m = build('krov');
    const beams = allBeams(m);
    const rafter = beams.find((b) => b.role === 'rafter' && b.start.y < 0);
    const post = beams.find((b) => b.role === 'post');
    if (!rafter || !post) throw new Error('chybí krokev / sloupek');
    const [s, e] = beamEnds(m, rafter);
    expect([Math.round(s?.point.y ?? 0), Math.round(e?.point.y ?? 0)]).toEqual([-500, 4000]);
    const [ps, pe] = beamEnds(m, post);
    expect([Math.round(ps?.point.z ?? 0), Math.round(pe?.point.z ?? 0)]).toEqual([0, 2600]);
    const purlin = beams.find((b) => b.role === 'purlin');
    if (!purlin) throw new Error('chybí vaznice');
    expect(beamEnds(m, purlin).map((x) => Math.round(x.point.x))).toEqual([-500, 10500]);
    expect(beams.filter((b) => b.role === 'collar').every((b) => b.startCut?.kind === 'element')).toBe(true);
  });
});
