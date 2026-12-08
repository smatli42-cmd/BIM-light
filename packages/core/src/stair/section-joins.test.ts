// Schodiště v řezu proti deskám a stěnám podle priorit spojování (navrh-schodiste-materialy-rez 3.2, etapa MS1):
// překryv těles se kreslí jednou – vyšší úroveň materiálu prořízne nižší, při stejné úrovni ustoupí schodiště
// (tabulka druhů prvků, sloupec sectionJoin). Stejný materiál se pak spojí bez čáry (wall/cut-lines.ts).
import { describe, expect, it } from 'vitest';
import { must } from '../ai/scenario-helpers.ts';
import { polygonsArea, unionAll, type PlanePolygon } from '../covering/polygon.ts';
import { SkipLog } from '../draw-guard/skip-log.ts';
import { vec } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { buildSample } from '../samples/index.ts';
import { rect } from '../samples/scene-helpers.ts';
import { STAIR_Z3_SCENE } from '../samples/scenes-schodiste-k2.ts';
import { STAIR_MATERIALS_SECTION_SCENE } from '../samples/scenes-schodiste-materialy.ts';
import { STAIR_Z1_SCENE } from '../samples/scenes-schodiste-stopa.ts';
import type { Sample } from '../samples/types.ts';
import { effectiveFrame } from '../section/frame.ts';
import { sectionItems, type CutItem } from '../section/items.ts';
import { drawSection } from '../section/draw.ts';
import { joinSectionCuts } from '../section/joins.ts';
import { mergedSeams } from '../section/merged-seams.ts';
import { sectionElements } from '../section/visible.ts';
import { testEditor } from './test-editor.ts';

const P = 'navrh-schodiste-materialy-rez 3.2';

function cuts(m: Model, sectionId: string) {
  const s = must(m.sections[sectionId]);
  const els = sectionElements(m, s);
  const { cut } = sectionItems(els.model, s, els, effectiveFrame(m.sectionPresets, s), new SkipLog());
  return { before: cut, after: joinSectionCuts(els.model, cut) };
}

const shapes = (items: readonly CutItem[], pick: (id: string) => boolean, mat?: string): PlanePolygon[] =>
  items
    .filter((it) => pick(it.elementId))
    .flatMap((it) => it.pieces.filter((p) => !mat || p.materialId === mat).flatMap((p) => p.shapes));

const area = (ps: readonly PlanePolygon[]) => polygonsArea([...ps]);

/** Plocha sjednocení (i s dírami – podesta zapuštěná do desky je v ní díra). */
const merged = (ps: readonly PlanePolygon[]) =>
  area(ps.reduce<PlanePolygon[]>((acc, p) => unionAll(acc, [p]), []));

/** Plocha překryvu dvou skupin ploch (mm²). */
const overlap = (a: readonly PlanePolygon[], b: readonly PlanePolygon[]) =>
  merged(a) + merged(b) - merged([...a, ...b]);

const RC = 'Železobeton';

/** Překryv schodiště s ostatními před spojením a po něm; plochy kusů (`name` = u ostatních jen ten materiál). */
function stats(m: Model, sectionId: string, other: (id: string) => boolean, name?: string) {
  const { before, after } = cuts(m, sectionId);
  const mat = name && must(Object.values(m.materials).find((x) => x.name === name)).id;
  const stair = (id: string) => !!m.stairs[id];
  return {
    overlapBefore: overlap(shapes(before, stair), shapes(before, other)),
    overlapAfter: overlap(shapes(after, stair), shapes(after, other)),
    stairBefore: area(shapes(before, stair)),
    stairAfter: area(shapes(after, stair)),
    otherBefore: area(shapes(before, other, mat)),
    otherAfter: area(shapes(after, other, mat)),
  };
}

const sectionOf = (m: Model) => must(Object.values(m.sections).find((s) => s.kind === 'section')).id;

/** Hala: dole ŽB 300 + anhydrit 150, nahoře ŽB 250 + dřevěná podlaha 120; ŽB deska s obkladem, řez schodištěm. */
function hall() {
  const ai = testEditor();
  const type = (name: string) => must(Object.values(ai.model().slabTypes).find((t) => t.name === name)).id;
  const [upper = ''] = ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3100, height: 3000 });
  const r = { a: { x: -300, y: -300 }, b: { x: 3000, y: 6000 } };
  const slab = (storeyId: string, name: string, topOffset: number) =>
    must(ai.call<string[]>('slab.create', { storeyId, typeId: type(name), rect: r, topOffset })[0]);
  const base = slab(ai.storeyId, 'ŽB základová deska 300', -150);
  const ceiling = slab(upper, 'ŽB strop 250', -120);
  const floorDown = slab(ai.storeyId, 'Podlaha anhydrit 150', 0);
  const floorUp = slab(upper, 'Podlaha dřevěná 120', 0);
  const flight = (x: number) => [vec(x, 500), vec(x, 5200)];
  const [id = ''] = ai.call<string[]>('stair.create', {
    storeyId: ai.storeyId,
    footprint: [{ kind: 'flight', left: flight(0), right: flight(1000) }],
  });
  ai.call('stair.setAssembly', {
    stairId: id,
    from: 'zb-deska-obklad',
    parts: [{ part: 'body', foot: { auto: true }, head: { auto: true } }],
  });
  const [sectionId = ''] = ai.call<string[]>('stair.section', { stairId: id });
  return { ai, m: ai.model(), sectionId, base, ceiling, floorDown, floorUp };
}

/** Materiál anhydritu přesunutý do úrovně priority s názvem `level` (výjimka materiálu). */
function anhydritTo(h: ReturnType<typeof hall>, level: string) {
  const anhydrite = must(Object.values(h.m.materials).find((x) => x.name.startsWith('Anhydrit')));
  const mat = anhydrite.id;
  const levelId = must(must(h.m.joinPriorities).levels.find((l) => l.name === level)).id;
  h.ai.call('material.setJoinLevel', { materialIds: [mat], levelId });
  // Plochy jen anhydritu (izolace pod ním zůstává níž a ustupuje dál).
  return stats(h.ai.model(), h.sectionId, (id) => id === h.floorDown, anhydrite.name);
}

describe(`${P}: pořadí přednosti (MS1)`, () => {
  it(`${P} anhydrit přesunutý nad železobeton: podlaha ořízne těleso schodiště, ne naopak`, () => {
    const st = anhydritTo(hall(), 'Ocel a kovy');
    expect(st.overlapBefore).toBeGreaterThan(1000);
    expect(st.overlapAfter).toBeLessThan(1);
    expect(st.otherAfter).toBeCloseTo(st.otherBefore, -1);
    expect(st.stairAfter).toBeLessThan(st.stairBefore - 100);
  });

  it(`${P} stejná úroveň, jiný materiál: schodiště ustoupí desce (sectionJoin.order deska 4 > schodiště 2)`, () => {
    const st = anhydritTo(hall(), 'Nosný železobeton');
    expect(st.overlapAfter).toBeLessThan(1);
    expect(st.otherAfter).toBeCloseTo(st.otherBefore, -1);
    expect(st.stairAfter).toBeLessThan(st.stairBefore - 1000);
  });
});

describe(`${P}: schodiště × deska a podlaha (MS1)`, () => {
  it(`${P} nástup na potěru: ŽB těleso prořízne anhydrit (Beton prostý / anhydrit je níž), nic se nepřekrývá`, () => {
    const h = hall();
    const st = stats(h.m, h.sectionId, (id) => id === h.floorDown);
    expect(st.overlapBefore).toBeGreaterThan(1000);
    expect(st.overlapAfter).toBeLessThan(1);
    // Celý překryv ustoupil podlaze (anhydrit), ne schodišti.
    expect(st.otherAfter).toBeCloseTo(st.otherBefore - st.overlapBefore, -1);
  });

  it(`${P} výstup do stropu: dřevěná podlaha nahoře ustoupí ŽB tělesu, ŽB strop zůstane celý`, () => {
    const h = hall();
    const up = stats(h.m, h.sectionId, (id) => id === h.floorUp);
    expect(up.overlapAfter).toBeLessThan(1);
    const all = stats(h.m, h.sectionId, (id) => !h.m.stairs[id]);
    expect(all.overlapAfter).toBeLessThan(1);
    const ceiling = stats(h.m, h.sectionId, (id) => id === h.ceiling, RC);
    expect(ceiling.otherAfter).toBeCloseTo(ceiling.otherBefore, -1);
  });
});

/** Rovné ŽB schodiště zasahující 100 mm do obvodové zdi (vetknutí), řez napříč ramenem. */
const wallScene: Sample = {
  key: 'test',
  title: 'test',
  kind: 'scena',
  date: '2026-12-08',
  description: '',
  build(c) {
    rect(c, 'Zdivo 300', 6000, 4000);
    c.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: vec(800, 400),
      width: 1000,
    });
    c.run('section.create', { start: vec(2000, -1000), end: vec(2000, 5000), direction: 'left' });
  },
};

describe(`${P}: schodiště × stěna (MS1)`, () => {
  it(`${P} konzolové / vetknuté ve zdi: ŽB stupně prořízou zdivo (Nosný železobeton nad Zdivem)`, () => {
    const m = buildSample(wallScene, sequentialIds());
    const st = stats(m, sectionOf(m), (id) => m.elements[id]?.category === 'wall');
    expect(st.overlapBefore).toBeGreaterThan(1000);
    expect(st.overlapAfter).toBeLessThan(1);
    expect(st.stairAfter).toBeCloseTo(st.stairBefore, -1);
  });
});

/** Zkušební scéna a navíc řez schodištěm (stair.section). */
const withSection = (scene: Sample): Sample => ({
  ...scene,
  build(c) {
    scene.build(c);
    for (const stairId of Object.keys(c.model.stairs)) c.run('stair.section', { stairId });
  },
});

describe(`${P}: zkušební schodiště Z1, Z3 a scéna MS1`, () => {
  for (const scene of [STAIR_Z1_SCENE, STAIR_Z3_SCENE, STAIR_MATERIALS_SECTION_SCENE])
    it(`${P} ${scene.key}: v žádném řezu se schodiště nepřekrývá s deskou ani stěnou`, () => {
      const m = buildSample(withSection(scene), sequentialIds());
      const sections = Object.keys(m.sections);
      expect(sections.length).toBeGreaterThan(0);
      for (const sectionId of sections) {
        const st = stats(m, sectionId, (x) => !m.stairs[x]);
        expect(st.overlapAfter).toBeLessThan(1);
      }
    });
});

describe(`${P}: stejný materiál bez čáry (MS1)`, () => {
  it(`${P} ŽB těleso a ŽB deska: na společné spáře není žádná čára (ani pohledová hrana za rovinou)`, () => {
    const m = buildSample(STAIR_MATERIALS_SECTION_SCENE, sequentialIds());
    let checked = 0;
    for (const s of Object.values(m.sections).filter((x) => x.kind === 'section')) {
      const seams = mergedSeams(m, cuts(m, s.id).after);
      checked += seams.length;
      const lines = drawSection(m, s.id).primitives.filter((p) => p.kind === 'line');
      for (const [a, b] of seams) {
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const hit = lines.filter((l) =>
          l.points.some((p, i) => {
            const q = l.points[(i + 1) % l.points.length] ?? p;
            const d = Math.hypot(q.x - p.x, q.y - p.y);
            if (d < 1e-6) return false;
            const t = ((mid.x - p.x) * (q.x - p.x) + (mid.y - p.y) * (q.y - p.y)) / (d * d);
            if (t <= 0 || t >= 1) return false;
            return Math.hypot(p.x + (q.x - p.x) * t - mid.x, p.y + (q.y - p.y) * t - mid.y) < 0.5;
          }),
        );
        expect(hit.map((l) => l.source.role)).toEqual([]);
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
