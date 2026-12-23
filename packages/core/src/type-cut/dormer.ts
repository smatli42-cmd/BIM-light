// Typ vikýře na vzorovém kusu střechy pro Editor typů (docs/maketa-editor-typu-ostatni.md 2.7): sedlová střecha
// s podlahou a jedním vikýřem s oknem se postaví jednou z příkazů, typ se do kopie vloží a díly přepočítá generátor
// vikýře (základ 4). Řez jde kolmo k okapu mimo sloupek okna; 3D je v dormer-solids.ts.
import { vec, type Vec2 } from '../geometry/index.ts';
import { dormerGeometry, type DormerGeometry } from '../dormer/geometry.ts';
import { dormerPart, generateDormer } from '../dormer/generate.ts';
import type { Dormer, DormerType } from '../dormer/types.ts';
import type { Id } from '../ids/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { allRoofs } from '../roof/queries.ts';
import { roofCut } from '../roof/section.ts';
import type { Roof } from '../roof/types.ts';
import { buildSample } from '../samples/build.ts';
import type { SampleContext } from '../samples/types.ts';
import { slabCut, wallCut } from '../section/cut.ts';
import { sectionFrame } from '../section/frame.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Wall } from '../wall/types.ts';
import { fillSectionCut, type FillSlice } from '../window/section-cut.ts';
import type { WindowType } from '../window/types.ts';
import { only } from './models.ts';
import { cutPart, type TypeCut, type TypeCutPart } from './types.ts';

const ID_PREFIX = 0xab;
/** Vzorové rozměry: střecha (hřeben podél x) a vikýř na ní. */
export const DORMER_SAMPLE = {
  ...{ length: 6400, span: 14000, slope: 42, overhang: 400 },
  ...{ width: 2600, frontHeight: 1650, pitch: 8, eave: 1200 },
} as const;
/** Tlusté skladby se do nízkého čela nevejdou – zkusí se vyšší. */
const HEIGHTS = [DORMER_SAMPLE.frontHeight, 2100, 2600] as const;

function build(c: SampleContext): void {
  const { length, span, slope, overhang, width, frontHeight, pitch, eave } = DORMER_SAMPLE;
  const rect = { a: vec(0, 0), b: vec(length, span) };
  const typeId = Object.keys(c.model.roofTypes)[0];
  const edge = (gable: boolean) => ({ kind: gable ? 'gable' : 'slope', slope, overhang });
  const [roofId] = c.run('roof.create', {
    ...{ storeyId: c.storeyId, typeId, rect, refOffset: 0 },
    edges: [edge(false), edge(true), edge(false), edge(true)],
  });
  c.run('slab.create', {
    ...{ storeyId: c.storeyId, typeId: c.slabType('ŽB strop 250'), topOffset: 0 },
    rect: { a: vec(0, 450), b: vec(length, span - 450) },
  });
  const [windowId] = c.run('windowType.create', { template: 'okno-2k', name: 'Okno do vikýře' });
  c.run('windowType.update', { typeId: windowId, width: 1800, height: 1000 });
  c.run('dormer.create', {
    ...{ roofId, point: vec(length / 2, eave), width, frontHeight, roofTo: 'slope', slope: pitch },
    ...{ overhangFront: 300, overhangSide: 220 },
    window: { typeId: windowId },
  });
}

let built: Model | null = null;
const scene = (): Model =>
  (built ??= buildSample(
    { key: 'type-dormer', title: '', description: '', kind: 'scena', date: '', build },
    sequentialIds(ID_PREFIX),
  ));

export interface DormerSample {
  readonly model: Model;
  readonly g: DormerGeometry;
  readonly dormer: Dormer;
  readonly main: Roof;
  readonly roof: Roof;
  readonly front: Wall;
  readonly window: { readonly opening: Opening; readonly type: WindowType } | null;
}

/** Typ střechy, na které vikýře typu stojí (jinak první typ projektu) – skladba „jako hlavní střecha“. */
export function hostRoofType(project: Model, typeId: Id): Id | null {
  const d = Object.values(project.dormers).find((x) => x.settings.typeId === typeId);
  const host = d && project.elements[d.roofId];
  return host?.category === 'roof' ? host.typeId : (Object.keys(project.roofTypes)[0] ?? null);
}

function withType(project: Model, t: DormerType, height: number) {
  const base = scene();
  const source = only(Object.values(base.dormers), 'vikýř');
  const main0 = only(
    allRoofs(base).filter((r) => r.id === source.roofId),
    'střechu',
  );
  const main: Roof = { ...main0, typeId: hostRoofType(project, t.id) ?? main0.typeId };
  const dormer: Dormer = {
    ...source,
    settings: { ...source.settings, typeId: t.id, frontHeight: height },
  };
  const model: Model = {
    ...base,
    materials: { ...base.materials, ...project.materials },
    compositions: { ...base.compositions, ...project.compositions },
    wallTypes: { ...base.wallTypes, ...project.wallTypes },
    roofTypes: { ...base.roofTypes, ...project.roofTypes },
    dormerTypes: { [t.id]: t },
    dormers: { [dormer.id]: dormer },
    elements: { ...base.elements, [main.id]: main },
  };
  return { model, main, dormer, g: dormerGeometry(model, main, dormer) };
}

/** Okno v čele se spodkem nad krytinou u vnitřního líce čela (tlustší čelo ho zvedne); null = nevejde se. */
function frontWindow(model: Model, frontId: Id, g: DormerGeometry): Opening | null | undefined {
  const o = Object.values(model.openings).find((x) => x.hostId === frontId && x.fill);
  if (!o) return undefined;
  const sill = Math.ceil((g.tw * g.tanMain + 50) / 10) * 10;
  return g.zf + sill + o.height + 80 > g.refZ ? null : { ...o, sill };
}

/** Vzorový vikýř s typem `t`. */
export function dormerSample(project: Model, t: DormerType): DormerSample {
  let why = '';
  for (const height of HEIGHTS) {
    const { model: m0, main, dormer, g } = withType(project, t, height);
    if (typeof g === 'string') {
      why = g;
      continue;
    }
    let model = generateDormer(m0, dormer, sequentialIds(ID_PREFIX + 1));
    const [front, roof] = [dormerPart(model, dormer, 'front'), dormerPart(model, dormer, 'roof')];
    if (!front || !('category' in front) || front.category !== 'wall') break;
    if (!roof || !('category' in roof) || roof.category !== 'roof') break;
    const opening = frontWindow(model, front.id, g);
    if (opening === null) continue;
    if (opening) model = { ...model, openings: { ...model.openings, [opening.id]: opening } };
    const type = opening?.fill && model.windowTypes[opening.fill.typeId];
    return { ...{ model, g, dormer, main, roof, front }, window: opening && type ? { opening, type } : null };
  }
  throw new Error(`Náhled typu: ${why || 'vikýř nevychází'}`);
}

export interface DormerCut extends TypeCut {
  /** Čelo a střecha vikýře zvlášť (`own` je obojí). */
  readonly front: readonly TypeCutPart[];
  readonly roof: readonly TypeCutPart[];
  /** Průřez oknem v čele. */
  readonly fill: readonly FillSlice[];
  /** Strop pod podkrovím (je i v `env`). */
  readonly floor: readonly TypeCutPart[];
  /** Bočnice za řezem. */
  readonly cheek: readonly Vec2[];
}

/** Vodorovná vzdálenost řezu od osy vikýře – osou prochází sloupek dvoukřídlého okna. */
const CUT_ASIDE = 450;

/** Řez kolmo k okapu: x = vodorovně od okapu do střechy (od `v0` do `v1`), y = výška nad podlahou. */
export function dormerTypeCut(s: DormerSample, v0: number, v1: number): DormerCut {
  const { model, g, main } = s;
  const at = (g.s0 + g.s1) / 2 - CUT_ASIDE;
  const f = sectionFrame({ points: [g.at(at, v0), g.at(at, v1)], direction: 'left', depth: 0 });
  const move = (p: Vec2) => vec(p.x + v0, p.y);
  const shift = (p: TypeCutPart): TypeCutPart => ({
    ...p,
    shapes: p.shapes.map((q) => ({ outer: q.outer.map(move), holes: q.holes.map((h) => h.map(move)) })),
    band: {
      ...p.band,
      path: { ...p.band.path, start: move(p.band.path.start), end: move(p.band.path.end) },
    },
  });
  const parts = (list: Parameters<typeof cutPart>[0][]) => list.map((p) => shift(cutPart(p)));
  const front = parts(wallCut(model, s.front, f, null));
  const roof = parts(roofCut(model, s.roof, f, null));
  const fill = s.window ? (fillSectionCut(model, s.window.opening, f)?.slices ?? []) : [];
  const floor = allSlabs(model).flatMap((d) => parts(slabCut(model, d, f, null)));
  return {
    ...{ front, roof, floor, own: [...front, ...roof], materials: model.materials },
    env: [...parts(roofCut(model, main, f, null)), ...floor],
    fill: fill.map((x) => ({ ...x, ring: x.ring.map(move) })),
    cheek: cheekShape(s, g.vf + g.tw),
  };
}

/** Horní líc hlavní střechy a spodní líc střechy vikýře nad bodem v (výška). */
export const mainTop = (g: DormerGeometry, v: number): number => g.zf + (v - g.vf) * g.tanMain;
export const dormerUnder = (g: DormerGeometry, v: number): number => g.refZ + (v - g.vf) * g.tanDormer;

/** Trojúhelník bočnice od `v0` dozadu (v, výška). */
export function cheekShape({ g }: DormerSample, v0: number): Vec2[] {
  const end = (g.refZ - g.zf) / (g.tanMain - g.tanDormer) + g.vf;
  return [vec(v0, mainTop(g, v0)), vec(end, mainTop(g, end)), vec(v0, dormerUnder(g, v0))];
}
