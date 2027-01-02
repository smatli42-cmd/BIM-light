// Přání z praxe 2. 1. 2027 (docs/STAV-vikyr.md, Rozhodl Code 37): Složit zpět na vikýř i s odchylkami, které uživatel
// potvrdí. Čísla v názvech = body akceptačního listu. Tři případy z praxe staví scéna slozit-odchylky.
import { describe, expect, it } from 'vitest';
import type { ComposePlan } from '../commands/dormer/compose-plan.ts';
import { vec } from '../geometry/index.ts';
import { oddDormers, type OddDormer } from '../samples/scenes-slozit-odchylky.ts';
import type { SampleContext } from '../samples/types.ts';
import { fixture } from '../testing/fixture.ts';
import type { Roof } from '../roof/types.ts';
import type { Wall } from '../wall/types.ts';
import { wallFootprint } from '../wall-roof/footprint.ts';
import { planCompose } from './deviations.ts';
import type { Dormer } from './types.ts';

const P = 'složit s odchylkami';

function scene() {
  const f = fixture();
  const ids = oddDormers(f as unknown as SampleContext);
  const plan = (id: string) => {
    const q = f.editor.query('dormer.composePlan', { elementId: id });
    if (!q.ok) throw new Error(q.error.message);
    return q.data as ComposePlan;
  };
  const compose = (d: OddDormer, confirm?: boolean) =>
    f.editor.execute('dormer.compose', { elementId: d.front, ...(confirm !== undefined && { confirm }) });
  const only = () => Object.values(f.model.dormers)[0] as Dormer;
  const locked = (d: OddDormer) =>
    Object.entries(d).flatMap(([k, id]) =>
      (f.model.elements[id] ?? f.model.slabOpenings[id])?.generator?.locked ? [k] : [],
    );
  return { f, ids, plan, compose, only, locked };
}
const keys = (parts: ComposePlan['manual']) => parts.map((p) => p.part);

describe(P, () => {
  it(`${P} 1: seznam má díl, dnešní míru, míru po složení a rozdíl, model se nezmění`, () => {
    const s = scene();
    const before = s.f.model;
    const p = s.plan(s.ids.facade.front);
    expect(p).toMatchObject({ state: 'confirm', problem: null, lost: [] });
    expect(keys(p.aligned)).toEqual(['front', 'cheekA', 'cheekB', 'roof', 'hole']);
    expect(p.aligned[1]).toMatchObject({
      title: 'Levá bočnice',
      diffs: [{ name: 'délka', now: 3899, after: 3960.9, diff: 61.9, unit: 'mm' }],
    });
    expect(p.aligned[4]?.diffs).toEqual([
      { name: 'konec od okapu', now: 4223.3, after: 4221.3, diff: 2, unit: 'mm' },
    ]);
    const r = s.compose(s.ids.facade);
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).toContain('confirm: true');
    expect(s.f.model).toBe(before);
  });

  for (const key of ['facade', 'wide', 'stair'] as const)
    it(`${P} 2, 5: případ „${key}“ jde po potvrzení složit a jeden krok Zpět vrátí vše`, () => {
      const s = scene();
      const before = s.f.model;
      expect(s.compose(s.ids[key], false).ok).toBe(false);
      const p = s.plan(s.ids[key].front);
      expect(s.compose(s.ids[key], true).ok).toBe(true);
      expect(s.locked(s.ids[key]).sort()).toEqual(keys(p.manual).sort());
      s.f.editor.undo();
      expect(s.f.model).toEqual(before);
    });

  it(`${P} 5: čelo předsazené o 120 mm zůstane na místě a tvar střechy se nezmění`, () => {
    const s = scene();
    const front = (s.f.model.elements[s.ids.facade.front] as Wall).path;
    const edge = (r: Roof) => {
      const y = Math.max(...r.outline.map((p) => p.y));
      const e = r.edges[0]!;
      // Okraj přesahu a výška střechy v něm.
      return [y + e.overhang, r.refOffset - Math.tan((e.slope * Math.PI) / 180) * e.overhang];
    };
    const was = edge(s.f.model.elements[s.ids.facade.roof] as Roof);
    s.compose(s.ids.facade, true);
    expect(s.only().settings).toMatchObject({ width: 3600, eaveDistance: -120, overhangFront: 280 });
    expect((s.f.model.elements[s.ids.facade.front] as Wall).path).toEqual(front);
    edge(s.f.model.elements[s.ids.facade.roof] as Roof).forEach((v, i) => expect(v).toBeCloseTo(was[i]!, 0));
    // Vikýř s čelem před okapem jde dál upravovat.
    s.f.run('dormer.update', { dormerId: s.only().id, width: 3400 });
    // Na střeše před okapem stát nemůže: odstup se srovná na nulu, záporný zadaný program odmítne.
    const put = { dormerId: s.only().id, front: 'roof', frontHeight: 2100 };
    expect(s.f.editor.execute('dormer.update', { ...put, eaveDistance: -50 }).ok).toBe(false);
    s.f.run('dormer.update', put);
    expect(s.only().settings).toMatchObject({ front: 'roof', eaveDistance: 0 });
  });

  it(`${P} 5: široký vikýř nechá kratší střechu a otvor s osmi rohy, bočnice dotáhne`, () => {
    const s = scene();
    const { roof, hole, cheekA } = s.ids.wide;
    const was = [(s.f.model.elements[roof] as Roof).outline, s.f.model.slabOpenings[hole]!.outline];
    s.compose(s.ids.wide, true);
    expect(s.only().settings).toMatchObject({ width: 19310, slope: 3 });
    expect([(s.f.model.elements[roof] as Roof).outline, s.f.model.slabOpenings[hole]!.outline]).toEqual(was);
    const ys = wallFootprint(s.f.model, s.f.model.elements[cheekA] as Wall).map((p) => p.y);
    expect(Math.max(...ys)).toBeCloseTo(4060, 0);
    // Vikýř žije dál: dotaz ho spočítá, Kontrola nic nehlásí, úprava projde.
    expect(s.f.editor.query('dormer.list', {})).toMatchObject({ data: [{ depth: 4453 }] });
    expect(JSON.stringify(s.f.editor.query('model.check', {}))).not.toContain('dormerPlace');
    s.f.run('dormer.update', { dormerId: s.only().id, frontBase: 20, frontHeight: 2757 });
    const before = s.f.model;
    const r = s.f.editor.execute('dormer.restore', { dormerId: s.only().id });
    expect(JSON.stringify(r)).toContain('Vrátit generátoru nejde');
    expect(s.f.model).toBe(before);
  });

  it(`${P} 5: široký vikýř s čelem předsazeným o 120 mm jde složit také`, () => {
    const s = scene();
    s.f.run('wall.move', { wallIds: [s.ids.wide.front], vector: vec(0, -120) });
    expect(s.compose(s.ids.wide, true).ok).toBe(true);
    expect(s.only().settings).toMatchObject({ width: 19310, eaveDistance: -120 });
    expect(s.locked(s.ids.wide)).toEqual(['roof', 'hole']);
    s.f.editor.undo();
    // Ruční střecha má ve sloupci Dnes míry z modelu, ne z přepsaného obrysu.
    const roof = s.plan(s.ids.wide.front).manual.find((x) => x.part === 'roof');
    expect(roof?.diffs).toContainEqual({
      name: 'přední hrana od okapu',
      now: 0,
      after: -120,
      diff: 120,
      unit: 'mm',
    });
  });

  it(`${P} 5: u vikýře se střechou o 400 mm širší se přesah přečte ze stěn, nic nezůstane ruční`, () => {
    const s = scene();
    s.compose(s.ids.stair, true);
    expect(s.only().settings).toMatchObject({ width: 3000, overhangSide: 400 });
    expect(s.locked(s.ids.stair)).toEqual([]);
  });

  it(`${P} 5: střecha vikýře s okapem na jiné hraně obrysu dá stejné míry`, () => {
    const s = scene();
    const m = s.f.model;
    const roof = m.elements[s.ids.stair.roof] as Roof;
    const turn = <T>(l: readonly T[], k: number) => l.map((_, i) => l[(i - k + 4) % 4] as T);
    for (const k of [1, 2, 3]) {
      const turned = { ...roof, outline: turn(roof.outline, k), edges: turn(roof.edges, k) };
      let n = 0;
      const r = planCompose(
        { ...m, elements: { ...m.elements, [roof.id]: turned } },
        roof.id,
        () => `n${n++}`,
      );
      if (typeof r === 'string') throw new Error(r);
      expect(r.composed.dormer.settings).toMatchObject({
        width: 3000,
        overhangSide: 400,
        overhangFront: 400,
      });
    }
  });

  it(`${P} (kontrola rozdílu): co jde složit bez potvrzení, složí se i s ním, i když je míra mimo meze`, () => {
    const s = scene();
    s.compose(s.ids.stair, true);
    s.f.run('dormer.detach', { dormerIds: [s.only().id] });
    s.f.run('roof.update', { roofIds: [s.ids.stair.roof], overhang: 1600 });
    s.f.run('wall.setType', { wallIds: [s.ids.stair.cheekB], typeId: s.f.type('Příčka 125') });
    expect(s.compose(s.ids.stair, false).ok).toBe(true);
    s.f.editor.undo();
    expect(s.plan(s.ids.stair.front).state).toBe('confirm');
    expect(s.compose(s.ids.stair, true).ok).toBe(true);
  });

  it(`${P} 3: okna, dveře, kóty, značky a jiná skladba složení přežijí na svém místě`, () => {
    const s = scene();
    const { front, cheekA, cheekB } = s.ids.facade;
    const { f } = s;
    f.run('window.place', { wallId: cheekA, template: 'okno-2k', offset: 2200, sill: 1200 });
    f.run('wall.setType', { wallIds: [cheekB], typeId: f.type('Příčka 125') });
    const refs = [cheekA, cheekB].map((wallId) => ({ wallId, face: 'ref' }));
    f.run('dimension.create', { kind: 'linear', refs, viewId: f.viewId });
    f.run('wallTag.create', { wallIds: [front], viewId: f.viewId });
    const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(14000, 9000) });
    const typeId = Object.keys(f.model.coveringTypes)[0];
    f.run('covering.assign', { roomId, place: 'walls', typeId, wallId: front, side: 'opp' });
    const before = f.model;
    const at = (m: typeof before) =>
      Object.values(m.openings)
        .filter((o) => o.fill && [front, cheekA].includes(o.hostId))
        .map((o) => {
          const { start, end } = (m.elements[o.hostId] as Wall).path;
          const [l, c] = [Math.hypot(end.x - start.x, end.y - start.y), o.offset + o.width / 2];
          return [start.x + ((end.x - start.x) * c) / l, start.y + ((end.y - start.y) * c) / l];
        });
    const p = s.plan(front);
    expect(p.lost).toEqual([]);
    expect(p.manual.map((x) => [x.part, x.diffs[0]?.name])).toEqual([['cheekB', 'typ']]);
    expect(s.compose(s.ids.facade, true).ok).toBe(true);
    for (const k of ['openings', 'dimensions', 'wallTags', 'slabOpenings', 'elements', 'relations'] as const)
      expect(Object.keys(f.model[k])).toEqual(expect.arrayContaining(Object.keys(before[k])));
    expect(f.model.rooms).toEqual(before.rooms);
    at(f.model).forEach((q, i) => q.forEach((v, j) => expect(v).toBeCloseTo(at(before)[i]![j]!, 0)));
    expect(f.wall(cheekB).typeId).toBe(f.type('Příčka 125'));
    expect(f.wall(cheekB).path).toEqual((before.elements[cheekB] as Wall).path);
  });

  it(`${P} 4: bez bočnice, s bočnicí 700 mm od kraje a se střechou o 700 mm kratší řekne proč a nic nezmění`, () => {
    const s = scene();
    const { f } = s;
    const blocked = (d: OddDormer, text: string | RegExp) => {
      const before = f.model;
      const p = s.plan(d.front);
      expect(p.state).toBe('blocked');
      expect(p.problem).toMatch(text);
      expect(s.compose(d, true).ok).toBe(false);
      expect(f.model).toBe(before);
    };
    const { wide, stair, facade } = s.ids;
    const roof = f.model.elements[wide.roof] as Roof;
    const end = Math.max(...roof.outline.map((p) => p.y));
    f.run('roof.setOutline', {
      roofId: wide.roof,
      outline: roof.outline.map((p) => (p.y === end ? vec(p.x, p.y - 167) : p)),
    });
    blocked(wide, /Střecha vikýře: zadní hrana od okapu se liší o 700 mm, smí nejvýš 600 mm/);
    const sr = f.model.elements[stair.roof] as Roof;
    const x = Math.min(...sr.outline.map((p) => p.x));
    f.run('roof.setOutline', {
      roofId: stair.roof,
      outline: sr.outline.map((p) => (p.x === x ? vec(p.x - 300, p.y) : p)),
    });
    blocked(stair, /je 700 mm od kraje střechy vikýře, smí nejvýš 600 mm/);
    f.run('selection.delete', { wallIds: [facade.cheekB] });
    blocked(facade, 'Chybí pravá bočnice');
  });

  it(`${P} 6: vikýř bez odchylek se složí stejně s potvrzením i bez něj a seznam je prázdný`, () => {
    const s = scene();
    s.compose(s.ids.stair, true);
    s.f.run('dormer.detach', { dormerIds: [s.only().id] });
    expect(s.plan(s.ids.stair.roof)).toMatchObject({ state: 'ready', aligned: [], manual: [] });
    const plain = (d: Dormer) => ({ ...d, id: '' });
    expect(s.compose(s.ids.stair).ok).toBe(true);
    const today = plain(s.only());
    s.f.editor.undo();
    expect(s.compose(s.ids.stair, true).ok).toBe(true);
    expect(plain(s.only())).toEqual(today);
  });
});
