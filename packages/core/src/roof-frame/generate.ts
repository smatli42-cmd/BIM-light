// Zápis generátoru krovu do modelu (S4b, základ 16): trámy se párují podle klíče části – stejný klíč
// zachová id (kóty, výkazy a výběr přežijí přepočet), zamčený (ručně upravený) trám se nepřepíše,
// smazaný klíč (`removed`) se znovu nevytvoří, nepotřebné odemčené trámy zaniknou.
import { BEAM_IFC, type Beam, type BeamEndCut, type BeamPoint } from '../beam/types.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import { countWork } from '../memo/work-counts.ts';
import type { Model } from '../model/types.ts';
import { keepSame } from '../model/same.ts';
import { putElements } from '../model/update.ts';
import { findRoof } from '../roof/queries.ts';
import { deleteElements } from '../rules/delete.ts';
import { frameMembers } from './members.ts';
import type { CutSpec, MemberSpec, P3 } from './spec.ts';
import type { RoofFrame } from './types.ts';

/** Trámy daného generátoru. */
export const frameBeams = (m: Model, frameId: Id): Beam[] =>
  Object.values(m.elements).filter(
    (e): e is Beam => e.category === 'beam' && e.generator?.generatorId === frameId,
  );

/** Generátor krovu střechy (nejvýš jeden). */
export const frameOfRoof = (m: Model, roofId: Id): RoofFrame | undefined =>
  Object.values(m.roofFrames).find((f) => f.roofId === roofId);

const r2 = (v: number) => Math.round(v * 100) / 100;

function cutOf(c: CutSpec | undefined, ids: ReadonlyMap<string, Id>, roofId: Id): BeamEndCut | undefined {
  if (!c) return undefined;
  if (c.kind === 'roof') return { kind: 'roof', roofId };
  if (c.kind !== 'to') return c;
  const id = ids.get(c.key);
  return id ? { kind: 'element', elementId: id } : { kind: 'vertical' };
}

function toBeam(
  frame: RoofFrame,
  storey: { id: Id; elevation: number },
  spec: MemberSpec,
  id: Id,
  ids: ReadonlyMap<string, Id>,
  old?: Beam,
): Beam {
  const rel = (p: P3): BeamPoint => ({ x: r2(p.x), y: r2(p.y), z: r2(p.z - storey.elevation) });
  const startCut = cutOf(spec.startCut, ids, frame.roofId);
  const endCut = cutOf(spec.endCut, ids, frame.roofId);
  const { startCut: _s, endCut: _e, ...base } = old ?? ({} as Partial<Beam>);
  return {
    ...base,
    id,
    ifcClass: BEAM_IFC[spec.role].ifcClass,
    category: 'beam',
    discipline: 'structure',
    status: spec.status ?? frame.settings.status,
    variant: frame.variant,
    storeyId: storey.id,
    typeId: spec.typeId,
    role: spec.role,
    start: rel(spec.start),
    end: rel(spec.end),
    rotation: spec.rotation ?? 0,
    vAlign: spec.vAlign,
    hAlign: spec.hAlign,
    ...(startCut && { startCut }),
    ...(endCut && { endCut }),
    generator: { generatorId: frame.id, locked: false, key: spec.key },
  };
}

/**
 * Kus trámu, který rozdělil otvor (krokev `.d` / `.m1` / `.h`, pozednice `.0` / `.1`), se nestaví, když celý
 * trám uživatel zamkl nebo smazal – jinak by dřevo leželo dvakrát, nebo se smazaný trám vrátil. Střední kus se
 * nestaví ani přes zamčený krajní kus, který v tom místě byl dřív než druhý otvor.
 */
function coveredBy(existing: readonly Beam[], removed: ReadonlySet<string>) {
  const locked = new Set(existing.flatMap((b) => (b.generator?.locked ? (b.generator.key ?? []) : [])));
  return ({ role, key }: MemberSpec, built: boolean): boolean => {
    const part = role === 'rafter' ? /\.(d|h|m\d+)$/ : role === 'wallplate' ? /(\.[01])+$/ : null;
    const base = part ? key.replace(part, '') : key;
    if (base === key) return false;
    if (locked.has(base) || removed.has(base)) return true;
    return !built && /\.m\d+$/.test(key) && (locked.has(`${base}.d`) || locked.has(`${base}.h`));
  };
}

/** Přepočítá trámy generátoru z aktuální střechy (střecha chybí = model beze změny). */
export function generateFrame(model: Model, frame: RoofFrame, newId: IdGenerator): Model {
  const roof = findRoof(model, frame.roofId);
  const storey = roof && model.storeys[roof.storeyId];
  if (!roof || !storey) return model;
  countWork('roofFrame');
  const existing = frameBeams(model, frame.id);
  const byKey = new Map(existing.map((b) => [b.generator?.key ?? b.id, b] as const));
  const removed = new Set(frame.removed);
  const covered = coveredBy(existing, removed);
  const specs = frameMembers(model, roof, frame.settings).filter(
    (x) => !removed.has(x.key) && !covered(x, byKey.has(x.key)),
  );
  const ids = new Map<string, Id>();
  for (const b of existing) if (b.generator?.locked && b.generator.key) ids.set(b.generator.key, b.id);
  for (const m of specs) if (!ids.has(m.key)) ids.set(m.key, byKey.get(m.key)?.id ?? newId());
  const next = specs
    .filter((m) => !byKey.get(m.key)?.generator?.locked)
    .map((m) => {
      const old = byKey.get(m.key);
      return keepSame(old, toBeam(frame, storey, m, ids.get(m.key) as Id, ids, old));
    });
  const keep = new Set(next.map((b) => b.id));
  const gone = existing.filter((b) => !b.generator?.locked && !keep.has(b.id)).map((b) => b.id);
  // Krov vyšel stejně (fronta 21-1): model beze změny, nic navázaného se nepočítá znovu.
  if (!gone.length && next.every((b) => model.elements[b.id] === b)) return model;
  return putElements(deleteElements(model, gone), next);
}
