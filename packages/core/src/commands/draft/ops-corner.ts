// Příkazy Zaoblit a Zkosit 2D kresbu (ED1; AutoCAD FILLET / CHAMFER): dvě položky (čára, oblouk; Zaoblit
// i kružnice), dva sousední úseky jedné křivky (a.id = b.id), nebo polyline = všechny rohy křivky a.id.
// Výsledek u křivky zůstane jednou křivkou; jinak se položky zkrátí / prodlouží a přibude oblouk / úsečka
// s vlastnostmi první položky. Jeden krok Zpět. Logika v drafting/ops (fillet.ts, corners.ts).
import {
  chamferCut,
  chamferSecond,
  cutCorners,
  filletCut,
  type CornerCut,
} from '../../drafting/ops/corners.ts';
import { nearestSegment } from '../../drafting/ops/curve.ts';
import { chamferPair, filletPair, pairDirections, type CornerResult } from '../../drafting/ops/fillet.ts';
import { pathSegments } from '../../drafting/path.ts';
import type { DraftItem, DraftShape } from '../../drafting/types.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { addLike, editableDraft, PICK_SCHEMA, sameOwner, type DraftPickParam } from './ops-shared.ts';
import { pruneDraftDims } from './prune.ts';
import { putDraft } from './shared.ts';

interface CornerParams {
  a: DraftPickParam;
  b?: DraftPickParam;
  trim?: boolean;
  polyline?: boolean;
}

/** Vrchol křivky mezi dvěma sousedními úseky vybranými body. */
function sharedVertex(d: DraftItem, a: DraftPickParam, b: DraftPickParam): number {
  if (d.shape.kind !== 'polyline') return fail('invalid', 'Dva úseky jedné položky má jen křivka');
  const segs = pathSegments(d.shape.path);
  const n = segs.length;
  const i = nearestSegment(segs, a.point).index;
  const j = nearestSegment(segs, b.point).index;
  const closed = d.shape.path.closed;
  if (j === i + 1 || (closed && j === (i + 1) % n)) return j;
  if (i === j + 1 || (closed && i === (j + 1) % n)) return i;
  return fail('invalid', 'Úseky křivky spolu nesousedí');
}

/** Rohy křivky (všechny, nebo jeden vrchol). */
function onPolyline(m: Model, d: DraftItem, cut: CornerCut, vertex?: number) {
  if (d.shape.kind !== 'polyline') return fail('invalid', 'Volba Křivka platí jen pro křivku / obdélník');
  const path = cutCorners(d.shape.path, cut, vertex);
  if (!path) fail('invalid', 'Žádný roh křivky nejde upravit (oblouk nebo příliš krátký úsek)');
  return { model: pruneDraftDims(putDraft(m, { ...d, shape: { kind: 'polyline', path } })) };
}

/** Výsledek pro dvě položky: úprava obou, nová položka rohu. */
function applyPair(m: Model, da: DraftItem, db: DraftItem, r: CornerResult, ctx: CommandContext) {
  let model = m;
  if (r.a) model = putDraft(model, { ...da, shape: r.a });
  if (r.b) model = putDraft(model, { ...db, shape: r.b as DraftShape });
  if (!r.added) return { model: pruneDraftDims(model) };
  const add = addLike(model, da, r.added, ctx);
  return { model: pruneDraftDims(add.model), created: [add.id] };
}

const COMMON = {
  a: PICK_SCHEMA,
  b: PICK_SCHEMA,
  trim: { type: 'boolean', description: 'false = Bez oříznutí (položky se nezmění, jen přibude roh)' },
  polyline: { type: 'boolean', description: 'true = všechny rohy křivky a.id (AutoCAD volba Křivka)' },
} as const;

function pairOrVertex(m: Model, p: CornerParams) {
  const da = editableDraft(m, p.a.id);
  if (p.polyline) return { da, vertex: undefined as number | undefined, db: null };
  if (!p.b) return fail('invalid-params', 'Zadej b (druhou položku nebo úsek), nebo polyline: true');
  if (p.b.id === p.a.id) return { da, vertex: sharedVertex(da, p.a, p.b), db: null };
  const db = editableDraft(m, p.b.id);
  sameOwner([da, db]);
  return { da, vertex: undefined, db };
}

export const draftFillet = defineCommand<CornerParams & { radius: number }>({
  name: 'draft.fillet',
  label: 'Zaoblit 2D kresbu',
  description:
    'Zaoblí roh 2D kresby tečným obloukem (AutoCAD FILLET): a, b = {id, point} – dvě čáry / oblouky / ' +
    'kružnice, nebo dva sousední úseky jedné křivky (stejné id, point určí úsek); point = část, která ' +
    'zůstane. radius 0 = ostrý roh; dvě rovnoběžky = půlkruh. polyline: true = všechny rohy křivky a.id. ' +
    'trim: false = bez oříznutí. Vrací id nového oblouku (u dvou položek).',
  group: 'Kresba 2D',
  params: S.object({ ...COMMON, radius: { type: 'number', minimum: 0, description: 'poloměr (mm)' } }, [
    'a',
    'radius',
  ]),
  run(model, p, ctx) {
    const { da, db, vertex } = pairOrVertex(model, p);
    if (!db) return onPolyline(model, da, filletCut(p.radius), vertex);
    const r = filletPair(
      { shape: da.shape, at: p.a.point },
      { shape: db.shape, at: (p.b as DraftPickParam).point },
      p.radius,
      p.trim !== false,
    );
    return applyPair(model, da, db, r, ctx);
  },
});

export const draftChamfer = defineCommand<CornerParams & { d1: number; d2?: number; angleDeg?: number }>({
  name: 'draft.chamfer',
  label: 'Zkosit 2D kresbu',
  description:
    'Zkosí roh dvou rovných čar úsečkou (AutoCAD CHAMFER): a, b jako u draft.fillet; d1 = vzdálenost na ' +
    'první čáře od rohu, d2 = na druhé (výchozí d1), nebo angleDeg = úhel zkosení od první čáry. ' +
    'polyline: true = všechny rohy křivky (d1 na příchozím úseku). trim: false = bez oříznutí.',
  group: 'Kresba 2D',
  params: S.object(
    {
      ...COMMON,
      d1: { type: 'number', minimum: 0, description: 'vzdálenost na první čáře (mm)' },
      d2: { type: 'number', minimum: 0, description: 'vzdálenost na druhé čáře (mm)' },
      angleDeg: { type: 'number', description: 'úhel zkosení od první čáry (°), místo d2' },
    },
    ['a', 'd1'],
  ),
  run(model, p, ctx) {
    const { da, db, vertex } = pairOrVertex(model, p);
    const cut: CornerCut = (u1, u2) =>
      chamferCut(p.d1, p.angleDeg !== undefined ? chamferSecond(p.d1, p.angleDeg, u1, u2) : (p.d2 ?? p.d1))(
        u1,
        u2,
      );
    if (!db) return onPolyline(model, da, cut, vertex);
    const pa = { shape: da.shape, at: p.a.point };
    const pb = { shape: db.shape, at: (p.b as DraftPickParam).point };
    const dirs = pairDirections(pa, pb);
    const d2 =
      p.angleDeg !== undefined && dirs ? chamferSecond(p.d1, p.angleDeg, dirs.u1, dirs.u2) : (p.d2 ?? p.d1);
    if (!Number.isFinite(d2)) fail('invalid', 'Úhel zkosení se s druhou čarou neprotne');
    return applyPair(model, da, db, chamferPair(pa, pb, p.d1, d2, p.trim !== false), ctx);
  },
});
