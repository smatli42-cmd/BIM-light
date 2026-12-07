// Návrh tvaru schodiště z prostoru (navrh-schodiste-ai-2 část 2.3 varianta A, tabulka etap K3; rozhodl Code
// 120–123): pro obrys prostoru (místnost, otvor), podlaží a výšku zkusí předvolby tvaru ve čtyřech směrech podél
// stěn prostoru, vloží je do rohů prostoru (nebo k zadanému nástupu), nechá jen ty, které se do prostoru
// vejdou, nanečisto je založí (i s navázanými přepočty – otvor ve stropě) a spočítá kontroly. Vrací 3–5
// variant s n × h × b, nálezy a hotovým voláním stair.create (stopa po zónách). Model se nemění.
import { stairCreatePreset } from '../commands/stair/create-preset.ts';
import { followAll } from '../commands/follow.ts';
import type { CommandContext } from '../commands/types.ts';
import { add, dot, vec, type Vec2 } from '../geometry/index.ts';
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { stepsLabel } from './calc.ts';
import { stairChecks } from './checks.ts';
import { stairGeometry, type StairGeometry } from './geometry.ts';
import { STAIR_SHAPE_NAMES, type StairShape } from './presets.ts';
import { polygonArea } from './step-outline.ts';
import {
  dirOf,
  doorZones,
  exitOf,
  freeSide,
  hitsDoor,
  mainAngle,
  outlines,
  outside,
  placements,
  r1,
  shift,
} from './propose-fit.ts';

export interface ProposeInput {
  readonly storeyId: string;
  readonly space: readonly Vec2[];
  readonly start?: Vec2;
  readonly end?: Vec2;
  readonly height?: number;
  readonly width?: number;
  readonly typeId?: string;
  readonly shapes: readonly StairShape[];
  readonly variants: number;
}

export interface StairProposal {
  readonly shape: StairShape;
  readonly name: string;
  readonly direction: number;
  readonly turn: 'left' | 'right';
  readonly label: string;
  readonly risers: number;
  readonly riser: number;
  readonly tread: number;
  readonly slope: number;
  /** Půdorysné rozměry stopy podél a napříč směru výstupu (mm) a plocha (m²). */
  readonly size: { readonly length: number; readonly width: number };
  readonly area: number;
  readonly start: Vec2;
  readonly end: Vec2;
  readonly ok: boolean;
  readonly findings: readonly { readonly key: string; readonly text: string }[];
  readonly create: { readonly command: 'stair.create'; readonly args: Record<string, unknown> };
}

interface Trial {
  readonly model: Model;
  readonly id: string;
  readonly g: StairGeometry;
}

function trial(m: Model, args: Record<string, unknown>, follow: boolean): Trial | null {
  const ctx: CommandContext = { newId: sequentialIds(0xa7), variant: { kind: 'main' } };
  try {
    const r = stairCreatePreset.run(m, args as never, ctx);
    const id = r.created?.[0];
    const model = follow ? followAll(m, r.model, ctx) : r.model;
    const s = id ? model.stairs[id] : undefined;
    const g = s && stairGeometry(model, s);
    return id && g && typeof g !== 'string' ? { model, id, g } : null;
  } catch {
    return null;
  }
}

interface Fit {
  readonly args: Record<string, unknown>;
  readonly deg: number;
  readonly score: number;
}

/** Varianty, které se do prostoru vejdou (bez kontrol), s předběžným pořadím. */
function fits(m: Model, p: ProposeInput): Fit[] {
  const base = mainAngle(p.space);
  const doors = doorZones(m, p.storeyId);
  const out: Fit[] = [];
  for (const shape of p.shapes)
    for (const k of [0, 1, 2, 3])
      for (const turn of shape.startsWith('L') || shape.startsWith('U')
        ? (['left', 'right'] as const)
        : (['left'] as const)) {
        const deg = r1((((base + 90 * k) % 360) + 360) % 360);
        const args = {
          storeyId: p.storeyId,
          shape,
          origin: vec(0, 0),
          direction: deg,
          turn,
          footprintFrom: 'zones',
          ...(p.width !== undefined && { width: p.width }),
          ...(p.height !== undefined && { height: p.height }),
          ...(p.typeId && { typeId: p.typeId }),
        };
        const t = trial(m, args, false);
        if (!t) continue;
        const polys = outlines(t.g);
        const area = polys.reduce((a, q) => a + Math.abs(polygonArea(q)), 0);
        const moves = p.start ? [p.start] : placements(polys, p.space, deg);
        for (const mv of moves) {
          const placed = shift(polys, mv);
          if (outside(placed, p.space) > 1000) continue;
          const exit = add(exitOf(t.g), mv);
          const far = p.end ? Math.hypot(exit.x - p.end.x, exit.y - p.end.y) : 0;
          // Prostor před dveřmi: varianta jde dozadu (kontrola ji stejně ohlásí).
          const door = hitsDoor(placed, doors) ? 1e5 : 0;
          out.push({
            args: { ...args, origin: vec(r1(mv.x), r1(mv.y)) },
            deg,
            score: door + far + area / 1e4,
          });
        }
      }
  return out.sort((a, b) => a.score - b.score);
}

function proposal(m: Model, f: Fit, space: readonly Vec2[]): StairProposal | null {
  const t = trial(m, f.args, true);
  const s = t?.model.stairs[t.id];
  if (!t || !s) return null;
  // Zábradlí přidá create na volné straně (railings) – v návrhu ho nehlásíme.
  const bad = stairChecks(t.model, s, t.g).filter((c) => !c.ok && c.key !== 'railing');
  const u = dirOf(f.deg);
  const v = vec(-u.y, u.x);
  const pts = outlines(t.g).flat();
  const span = (a: Vec2) => Math.max(...pts.map((q) => dot(q, a))) - Math.min(...pts.map((q) => dot(q, a)));
  const st = t.g.steps;
  const shape = f.args['shape'] as StairShape;
  return {
    shape,
    name: STAIR_SHAPE_NAMES[shape],
    direction: f.deg,
    turn: f.args['turn'] as 'left' | 'right',
    label: stepsLabel(st.risers, st.riser, st.tread),
    risers: st.risers,
    riser: r1(st.riser),
    tread: r1(st.tread),
    slope: r1(st.slope),
    size: { length: Math.round(span(u)), width: Math.round(span(v)) },
    area: Math.round(outlines(t.g).reduce((a, q) => a + Math.abs(polygonArea(q)), 0) / 1e4) / 100,
    start: f.args['origin'] as Vec2,
    end: ((e) => vec(r1(e.x), r1(e.y)))(exitOf(t.g)),
    ok: bad.length === 0,
    findings: bad.map((c) => ({ key: c.key, text: c.text })),
    create: {
      command: 'stair.create',
      args: {
        storeyId: f.args['storeyId'],
        footprint: s.footprint,
        railings: freeSide(s.footprint, space),
        ...(f.args['height'] !== undefined && { height: f.args['height'] }),
        ...(f.args['typeId'] !== undefined && { typeId: f.args['typeId'] }),
      },
    },
  };
}

/** Kolik poloh jednoho tvaru se nanečisto založí a zkontroluje. */
const TRIES = 3;

/** Varianty tvaru schodiště pro prostor: nejvýš jedna na tvar (z nejlepších poloh ta s nejméně nálezy). */
export function proposeStairs(m: Model, p: ProposeInput): { variants: StairProposal[]; tried: number } {
  const all = fits(m, p);
  const byShape = new Map<string, Fit[]>();
  for (const f of all) {
    const k = f.args['shape'] as string;
    byShape.set(k, [...(byShape.get(k) ?? []), f]);
  }
  const best = [...byShape.values()].slice(0, p.variants + 2).flatMap((list) => {
    const tried = list
      .slice(0, TRIES)
      .map((f) => ({ f, v: proposal(m, f, p.space) }))
      .filter((x): x is { f: Fit; v: StairProposal } => !!x.v);
    tried.sort((a, b) => a.v.findings.length - b.v.findings.length || a.f.score - b.f.score);
    return tried.slice(0, 1);
  });
  const out = best
    .sort((a, b) => a.v.findings.length - b.v.findings.length || a.f.score - b.f.score)
    .map((x) => x.v)
    .slice(0, p.variants);
  return { variants: out, tried: all.length };
}
