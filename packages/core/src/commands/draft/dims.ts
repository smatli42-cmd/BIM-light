// Kóty 2D kresby (ED4, návrh Editor 2D -2; AutoCAD DIMRADIUS / DIMDIAMETER / DIMANGULAR / DIMARC / DIMALIGNED):
// vložení kóty navázané na kresbu a přepis hodnoty, který změní kótované (kóta řídí geometrii – Revit
// / AutoCAD parametrické kóty; ED2 kóta k bodu vložení). Platí ve všech vlastnících kresby (půdorys, řez,
// výkres, razítko, blok Editoru 2D).
import { DIM_POINTS, dimValue, sector } from '../../drafting/dim2d.ts';
import { liveDimPoints } from '../../drafting/dim2d-live.ts';
import { mapShape } from '../../drafting/transform.ts';
import type { DraftDimKind, DraftDimRef, DraftItem, DraftOwner, DraftShape } from '../../drafting/types.ts';
import { DRAFT_DIM_KINDS, draftOwnerId } from '../../drafting/types.ts';
import { rotate, type Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import type { LineType } from '../../line-type/library.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { draftCreate } from './draft.ts';
import { linearEnd, lineDimFrom, setFreeValue, setLineValue, type DimPick } from './dims-line.ts';
import { dimTextError } from '../../drafting/dim-text.ts';
import { segmentNear } from '../../drafting/tangents.ts';
import { draftOf, OWNER_FIELDS, ownerOf, PROP_FIELDS, putDraft, type OwnerParams } from './shared.ts';
import { shapeSegments } from '../../drafting/path.ts';
import { withFilletRadius } from '../../drafting/ops/fillet-radius.ts';
import { profileOfBlock } from '../../profile/block.ts';
import { profileStretch } from '../../profile/stretch.ts';
import { profileFilletArc, profileRotateEnd } from '../../profile/drive.ts';

type DimShape = Extract<DraftShape, { kind: 'dim' }>;

/** Výsledek geometrie (hodnota, nebo text chyby) → hodnota, nebo odmítnutí. */
const ok = <T>(r: T | string): T => (typeof r === 'string' ? fail('invalid', r) : r);

const ownerParams = (o: DraftOwner): OwnerParams => ({ [`${o.kind}Id`]: draftOwnerId(o) }) as OwnerParams;

/** Index úseku položky nejblíž bodu. */
function edgeIndex(d: DraftItem, near: Vec2): number {
  const segs = shapeSegments(d.shape);
  const seg = segmentNear(d, near);
  return segs.findIndex(
    (s) =>
      s.start.x === seg.start.x &&
      s.start.y === seg.start.y &&
      s.end.x === seg.end.x &&
      s.end.y === seg.end.y,
  );
}

interface DimParams extends OwnerParams {
  dim: DraftDimKind;
  of?: Id[];
  near?: Vec2[];
  points?: Vec2[];
  picks?: DimPick[];
  at: Vec2;
  text?: string | null;
  pen?: number | null;
  lineType?: LineType | null;
  annotationLayerId?: string;
  color?: string | null;
}

/** Tvar kóty a vlastník z parametrů (vazby podle kliknutých položek / bodů). */
function dimFrom(m: Model, p: DimParams): { owner: DraftOwner; shape: DimShape } {
  const ids = p.of ?? [];
  const near = p.near ?? [];
  if (p.dim === 'aligned' || p.dim === 'linear') {
    const picks = p.picks ?? (p.points ?? []).map((point) => ({ point }));
    if (picks.length < 1 || picks.length > 2)
      return fail('invalid-params', `${p.dim}: zadej picks nebo points [a, b]`);
    const r = lineDimFrom(m, ownerOf(p), p.dim, picks, p.at);
    return 'redirect' in r ? dimFrom(m, { ...p, ...r.redirect }) : r;
  }
  const need = p.dim === 'angle' ? 2 : 1;
  if (ids.length !== need) return fail('invalid-params', `${p.dim}: of = ${need} id položky`);
  const items = ids.map((id) => draftOf(m, id));
  const owner = (items[0] as DraftItem).owner;
  if (items.some((d) => JSON.stringify(d.owner) !== JSON.stringify(owner)))
    fail('invalid', 'Kótované položky patří různým výkresům nebo pohledům');
  const refs = items.map((d, i) => ({ draftId: d.id, edge: edgeIndex(d, near[i] ?? p.at) }));
  // Body se dopočtou z vazeb; tip poloměru míří k místu kóty.
  const stub: DimShape = {
    kind: 'dim',
    dim: p.dim,
    refs,
    points: Array.from({ length: DIM_POINTS[p.dim] - 1 }, () => p.at).concat([p.at]),
  };
  const pts = liveDimPoints(m, items[0] as DraftItem, stub);
  if (pts === stub.points)
    fail(
      'invalid',
      p.dim === 'angle' ? 'Úhel se kótuje mezi dvěma různoběžnými čarami' : 'Kótuj oblouk nebo kružnici',
    );
  return { owner, shape: { ...stub, points: [...pts] } };
}

export const draftDimension = defineCommand<DimParams>({
  name: 'draft.dimension',
  label: 'Kóta 2D',
  description:
    'Kóta 2D kresby navázaná na kresbu (ED4): dim = radius / diameter / arcLength (of = [id oblouku, kružnice ' +
    'nebo křivky], near = [bod na kótovaném oblouku]), angle (of = [id čáry, id čáry], near = body na nich), ' +
    'linear (vodorovně / svisle podle polohy at, Archicad) a aligned (šikmo): points = [a, b] (úchyty kresby ' +
    'nebo bod vložení bloku se navážou samy), nebo picks = [{point, id}] jako kliky myší – klik na čáru mimo ' +
    'úchyt = čára: jedna čára = délka, dvě rovnoběžné = kolmá vzdálenost, různoběžné = úhel, bod + čára = ' +
    'kolmá vzdálenost; vlastník jako u draft.create. at = poloha kótovací čáry / textu (u úhlu a oblouku určí výseč). text = přepsaný text. ' +
    'Kóta měří živě; draft.setDimValue přepíše hodnotu a změní kótované. Vrací id kóty.',
  group: 'Kresba 2D',
  params: S.object(
    {
      ...OWNER_FIELDS,
      dim: S.enumOf(DRAFT_DIM_KINDS, 'druh kóty'),
      of: { type: 'array', items: S.id },
      near: { type: 'array', items: S.point },
      points: { type: 'array', items: S.point, minItems: 2, maxItems: 2 },
      picks: {
        type: 'array',
        minItems: 1,
        maxItems: 2,
        items: S.object({ point: S.point, id: { oneOf: [S.id, { type: 'null' }] } }, ['point']),
      },
      at: { ...S.point, description: 'poloha kótovací čáry / textu' },
      text: { oneOf: [{ type: 'string' }, { type: 'null' }] },
      pen: PROP_FIELDS.pen as never,
      lineType: PROP_FIELDS.lineType as never,
      color: PROP_FIELDS.color as never,
      annotationLayerId: PROP_FIELDS.annotationLayerId as never,
    },
    ['dim', 'at'],
  ),
  run(model, p, ctx) {
    const { owner, shape } = dimFrom(model, p);
    const s = p.text ? { ...shape, text: p.text } : shape;
    // Vlastnosti čáry a hladina jako u draft.create (nezadané = výchozí, null = Dle hladiny – ED2b).
    const look = Object.fromEntries(
      (['pen', 'lineType', 'color', 'annotationLayerId'] as const).flatMap((k) =>
        p[k] === undefined ? [] : [[k, p[k]]],
      ),
    );
    return draftCreate.run(model, { ...ownerParams(owner), shape: s, ...look }, ctx);
  },
});

/** Nový poloměr oblouku, kružnice nebo zaoblení v křivce; v profilu zůstane obrys spojený (ED5, Rozhodl Code 54). */
function setRadius(
  m: Model,
  it: DraftItem,
  e: DraftDimRef | undefined,
  r: number,
  prof: string | null,
): Model {
  const pf = prof && profileFilletArc(m, prof, it, r);
  if (pf) return ok(pf);
  if (it.shape.kind === 'polyline' && e && 'edge' in e) {
    const path = ok(withFilletRadius(it.shape.path, e.edge, r));
    return putDraft(m, { ...it, shape: { ...it.shape, path } });
  }
  if (it.shape.kind !== 'circle' && it.shape.kind !== 'arc')
    fail('invalid', 'Poloměr jde změnit u oblouku a kružnice');
  return putDraft(m, { ...it, shape: { ...it.shape, radius: r } as DraftShape });
}

/** Kótované položky s novou hodnotou (kóta řídí geometrii). */
function applyValue(m: Model, d: DraftItem, s: DimShape, value: number): Model {
  const pts = liveDimPoints(m, d, s);
  // Blok profilu: kóty drží obrys spojený (ED5, Rozhodl Code 53, 54).
  const prof = d.owner.kind === 'block' && profileOfBlock(m, d.owner.blockId) ? d.owner.blockId : null;
  const refs = s.refs ?? [];
  // Kóta bez vazby: posune se bod kresby pod jejím koncem (standard 2.21), jinak odmítnutí.
  if (!refs.length && !prof) return setFreeValue(m, d, s, value);
  const target = (i: number) => {
    const r = refs[i];
    const it = r && 'draftId' in r ? m.drafts[r.draftId] : undefined;
    if (!it) return fail('invalid', 'Kóta není navázaná na kresbu – přepiš jen text');
    if (it.locked) fail('lock-violation', 'Kótovaná kresba je zamčená');
    return it;
  };
  if (s.dim === 'radius' || s.dim === 'diameter') {
    return setRadius(m, target(0), refs[0], s.dim === 'radius' ? value : value / 2, prof);
  }
  if (s.dim === 'arcLength') {
    const it = target(0);
    if (it.shape.kind !== 'arc') fail('invalid', 'Délku oblouku jde změnit u oblouku');
    const a = it.shape as Extract<DraftShape, { kind: 'arc' }>;
    return putDraft(m, { ...it, shape: { ...a, end: a.start + value / a.radius } });
  }
  if (s.dim === 'angle') {
    const it = target(1);
    const [v, , p2, at] = pts as [Vec2, Vec2, Vec2, Vec2];
    const sec = sector(v, pts[1] as Vec2, p2, at);
    const ang2 = Math.atan2(p2.y - v.y, p2.x - v.x);
    const atEnd = Math.abs(Math.sin((ang2 - (sec.from + sec.sweep)) / 2)) < 1e-6;
    const delta = ((value * Math.PI) / 180 - sec.sweep) * (atEnd ? 1 : -1);
    if (prof) return ok(profileRotateEnd(m, prof, v, p2, delta));
    return putDraft(m, { ...it, shape: mapShape(it.shape, (q) => rotate(q, v, delta), false) });
  }
  const [a, b] = pts as [Vec2, Vec2];
  // V bloku profilu kóta tvar protáhne (ED5, Rozhodl Code 53).
  // Lineární kóta měří vodorovně / svisle: protáhne se po měřeném směru, ne po šikmé spojnici.
  const end = s.dim === 'linear' ? linearEnd(a, b, pts[2] as Vec2) : b;
  if (prof) return ok(profileStretch(m, prof, a, end, value));
  return setLineValue(m, s, pts, target, value);
}

export const draftSetDimValue = defineCommand<{ id: Id; value: number }>({
  name: 'draft.setDimValue',
  label: 'Přepsat hodnotu kóty 2D',
  description:
    'Přepíše hodnotu navázané kóty 2D a změní kótované (kóta řídí geometrii): poloměr / průměr změní ' +
    'poloměr oblouku nebo kružnice, délka oblouku jeho úhel, úhel otočí druhou čáru kolem vrcholu, zarovnaná ' +
    'posune druhý bod (u kóty od bodu vložení bloku bod kresby). value v mm, u úhlu ve stupních.',
  group: 'Kresba 2D',
  params: S.object({ id: S.id, value: { type: 'number', exclusiveMinimum: 0 } }, ['id', 'value']),
  run(model, p, _ctx: CommandContext) {
    const d = draftOf(model, p.id);
    if (d.shape.kind !== 'dim') return fail('invalid', 'Položka není kóta 2D');
    const m = applyValue(model, d, d.shape, p.value);
    const nd = m.drafts[d.id] ?? d;
    const after = nd.shape.kind === 'dim' ? dimValue(nd.shape.dim, liveDimPoints(m, nd, nd.shape)) : NaN;
    if (Math.abs(after - p.value) > 0.05) fail('invalid', `Hodnotu ${p.value} se nepodařilo nastavit`);
    return { model: m };
  },
});

export const draftSetDimText = defineCommand<{ id: Id; text: string | null }>({
  name: 'draft.setDimText',
  label: 'Přepsat text kóty 2D',
  description:
    'Přepíše text kóty 2D (vědomá volba, standard 2.21): <> = skutečná hodnota s předponou / příponou ' +
    '(„cca <>“, „<> světlá“), nebo text bez číslic („EQ“). Jiné číslo místo rozměru se odmítne – rozměr mění ' +
    'draft.setDimValue. text null = vrátit skutečnou hodnotu. Kóty s přepsaným textem hlásí model.check (dimText).',
  group: 'Kresba 2D',
  params: S.object({ id: S.id, text: { oneOf: [{ type: 'string' }, { type: 'null' }] } }, ['id', 'text']),
  run(model, p) {
    const d = draftOf(model, p.id);
    if (d.shape.kind !== 'dim') return fail('invalid', 'Položka není kóta 2D');
    const t = p.text?.trim() || null;
    const bad = dimTextError(t);
    if (bad) return fail('invalid', bad);
    const { text: _old, ...rest } = d.shape;
    return { model: putDraft(model, { ...d, shape: t ? { ...rest, text: t } : rest }) };
  },
});

export const DRAFT_DIM_COMMANDS = [draftDimension, draftSetDimValue, draftSetDimText];
