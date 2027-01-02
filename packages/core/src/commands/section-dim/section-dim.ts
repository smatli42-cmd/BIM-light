// Příkazy délkové kóty v řezu (Revit / Archicad: kóta v řezu): vložení mezi dvě úrovně (svislá) nebo dva
// boky prvků (vodorovná), posun kótovací čáry, zámek. Mazání jako u výškových kót (levelDim.delete,
// selection.delete levelDimIds). Undo jako vše.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { alignedRows } from '../../section-dim/align.ts';
import { alongRows, chainOffset } from '../../section-dim/along.ts';
import { isPointRef, pointOf } from '../../section-dim/line-ends.ts';
import { lineRun } from '../../section-dim/layer-lines.ts';
import { naturalOrientation, refDirections, settlePlaces } from '../../section-dim/layer-targets.ts';
import type { SectionDimension, SectionDimOrientation, SectionDimRef } from '../../section-dim/types.ts';
import type { Section } from '../../section/types.ts';
import { alignedLine, refLine, sectionDimPoints } from '../../section-dim/points.ts';
import { sectionAnnotationLayer } from '../section/annotation-layer.ts';
import { REF } from '../level-dim/level-dim.ts';
import { S, type JsonSchema } from '../schema.ts';
import { sectionOf } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';

const isLayerRef = (x: JsonSchema) => x.properties?.['kind']?.enum?.[0] === 'layer';

const DIM_REF: JsonSchema = {
  oneOf: [
    ...(REF.oneOf ?? []).filter((x) => !isLayerRef(x)),
    S.object(
      {
        kind: { type: 'string', enum: ['layer'] },
        elementId: S.id,
        boundary: {
          type: 'integer',
          minimum: 0,
          description:
            'pořadí hranice: stěna od referenčního líce (1 = za první vrstvou), deska a střecha shora (0 = horní líc)',
        },
        band: { type: 'integer', minimum: 0, description: 'výškový pás skladby stěny, když jich má víc' },
        spot: {
          ...S.point,
          description: 'místo na výkrese (x = u, y = z), kde se šikmá čára měří; u kolmé kóty vybere rovinu',
        },
      },
      ['kind', 'elementId', 'boundary'],
    ),
    S.object(
      {
        kind: { type: 'string', enum: ['side'] },
        elementId: S.id,
        side: S.enumOf(
          ['left', 'right', 'axis', 'draft', 'point', 'edge', 'back'],
          'bok (axis = osa trámu, draft = bod 2D kresby řezu, point = vrchol obrysu dílce boardId, edge / back = ' +
            'viditelná hrana / zadní strana kaslíku, elementId = řez detailu podhledu; point bez boardId = konec šikminy ' +
            'nebo hřebene, vertex z dotazu sectionDim.points)',
        ),
        vertex: {
          type: 'integer',
          minimum: 0,
          description:
            'side draft: úchyt kresby podle draft.list; side point: vrchol obrysu dílce nebo konec z sectionDim.points',
        },
        boardId: {
          ...S.id,
          description:
            'hrana dílce skříně nebo lamely (slat:l1:3): elementId = skříň, side left / right / axis / point',
        },
      },
      ['kind', 'elementId', 'side'],
    ),
  ],
  description:
    'odkaz kóty: úroveň jako u výškové kóty (storey / edge / terrain – svislá kóta), nebo { kind: "side", ' +
    'elementId, side: "left" | "right" } = levý / pravý okraj stěny či desky na výkrese řezu (vodorovná); s boardId levá / pravá ' +
    'hrana dílce skříně (elementId = skříň; cíle sectionDim.sides), nebo { kind: "layer", elementId, boundary, spot? } = hranice ' +
    'vrstev stěny, desky a střechy nebo líc šikmé střechy (cíle sectionDim.layers), nebo { kind: "side", elementId, side: "point", ' +
    'vertex } = konec šikminy střechy či krokve nebo konec hřebene (cíle sectionDim.points); boky jde dát i na kaslík na trám a střechu',
};

const dimOf = (m: Model, id: Id): SectionDimension =>
  m.sectionDims[id] ?? fail('not-found', `Kóta v řezu ${id} neexistuje`);

/** Proč kóta mezi odkazy nejde. */
function whyNot(m: Model, s: Section, d: SectionDimension): string {
  const layers = [d.a, d.b].flatMap((r) => (r.kind === 'layer' ? [r] : []));
  const ends = isPointRef(d.a) || isPointRef(d.b);
  const lines = layers.map((r) => refLine(m, s, r));
  if (!layers.length && ends) return 'Podél šikminy jde měřit jen mezi dvěma jejími konci téhož směru';
  if (!layers.length || lines.includes(null)) return 'Kótovaný prvek ani úroveň v řezu není';
  if (d.orientation === 'aligned') return 'Kolmo jde měřit jen mezi rovnoběžnými šikmými čarami';
  if (layers.some((r, i) => !r.spot && lines[i] && lineRun(lines[i]) === 'sloped'))
    return 'Na šikmé čáře chybí místo `spot`, kde se má měřit';
  return 'V tomto směru a místě kótu na čáru vrstvy dát nejde';
}

/** Dva odkazy na touž hranici vrstev (deska přerušená prostupem ji má v řezu víckrát) dají kótu 0. */
const sameBoundary = (d: SectionDimension) =>
  d.a.kind === 'layer' && JSON.stringify(d.a) === JSON.stringify(d.b);

function put(m: Model, d: SectionDimension): Model {
  const s = sectionOf(m, d.sectionId);
  for (const r of [d.a, d.b]) {
    const id = r.kind === 'draft' ? r.draftId : r.kind === 'side' && r.side === 'draft' ? r.elementId : null;
    const owner = id ? m.drafts?.[id]?.owner : undefined;
    if (owner && !(owner.kind === 'section' && owner.sectionId === s.id))
      fail('invalid', 'Bod 2D kresby patří jinému výkresu než kóta');
  }
  if (sameBoundary(d)) fail('invalid', 'Oba odkazy kóty jsou táž hranice vrstev');
  if (!sectionDimPoints(m, s, d)) fail('not-found', whyNot(m, s, d));
  return { ...m, sectionDims: { ...m.sectionDims, [d.id]: d } };
}

type Placing = { sectionId: Id; offset?: number; alignWith?: Id };

/** Poloha čáry: zadaná, nebo převzatá z rovnoběžné kóty téhož řezu (alignWith). */
function lineOffset(m: Model, p: Placing, a: SectionDimRef, orientation: SectionDimOrientation): number {
  if (p.alignWith === undefined)
    return p.offset ?? fail('invalid', 'Chybí offset (poloha kótovací čáry) nebo alignWith');
  const e = dimOf(m, p.alignWith);
  const bad = () => fail('invalid', 'Zarovnat jde jen na rovnoběžnou kótu téhož řezu');
  if (e.sectionId !== p.sectionId || e.orientation !== orientation) return bad();
  if (orientation !== 'aligned') return e.offset;
  const end = pointOf(m, sectionOf(m, p.sectionId), a);
  if (end) return alongRows(m, p.sectionId, end).find((x) => x.id === e.id)?.offset ?? bad();
  const line = alignedLine(m, sectionOf(m, p.sectionId), { a });
  const row = line && alignedRows(m, p.sectionId, line).find((x) => x.id === e.id);
  return row ? row.offset : bad();
}

/** Směr kóty (zadaný, nebo podle odkazů) a odkazy s doplněným místem na šikmých čárách. */
function settle(m: Model, sectionId: Id, refs: readonly SectionDimRef[], given?: SectionDimOrientation) {
  const s = sectionOf(m, sectionId);
  const none = refs.some((r) => (r.kind === 'layer' || isPointRef(r)) && !refDirections(m, s, r).length);
  if (none) fail('not-found', 'Kótovaný prvek ani úroveň v řezu není');
  const orientation = given ?? naturalOrientation(m, s, refs);
  if (!orientation || refs.some((r) => !refDirections(m, s, r).includes(orientation)))
    return fail(
      'invalid',
      'Odkazy kóty nejdou měřit jedním směrem (úrovně a desky svisle, boky a vrstvy stěn vodorovně)',
    );
  return { orientation, refs: settlePlaces(m, s, refs, orientation) };
}

export const sectionDimCreate = defineCommand<{
  sectionId: Id;
  a: SectionDimRef;
  b: SectionDimRef;
  chain?: SectionDimRef[];
  orientation?: SectionDimOrientation;
  offset?: number;
  alignWith?: Id;
  annotationLayerId?: Id;
}>({
  name: 'sectionDim.create',
  label: 'Kóta v řezu',
  description:
    'Vloží délkovou kótu do řezu nebo pohledu: a, b = dvě úrovně (svislá kóta výšek) nebo dva boky prvků ' +
    '(vodorovná kóta po výkrese); chain = další odkazy téhož směru → řetězová kóta (a–b, b–chain[0], …) ' +
    'jedním krokem Zpět; offset = poloha kótovací čáry (u svislé u v mm po výkrese, u vodorovné z v mm), ' +
    'nebo alignWith = id rovnoběžné kóty téhož řezu, na jejíž přímku se čára zarovná (kóty 3). ' +
    'Na hranice vrstev a líce šikmé střechy (kind layer) jde měřit svisle, vodorovně i kolmo k šikmině (orientation: aligned, ' +
    'offset = u paty kótovací čáry na referenční rovině střechy); svisle a vodorovně se měří v místě `spot`. ' +
    'Mezi dvěma konci téže šikminy (sectionDim.points) měří aligned délku po spádu; offset je pak kolmá vzdálenost kótovací čáry ' +
    'od šikminy (mm, kladně nad ni), délka hřebene je vodorovná kóta mezi jeho konci. ' +
    'Hodnota se počítá z modelu (dotaz sectionDim.list), cíle viz levelDim.targets (kromě terrainMark a ground), sectionDim.sides a sectionDim.layers.',
  group: 'Kóta',
  params: S.object(
    {
      sectionId: S.id,
      a: DIM_REF,
      b: DIM_REF,
      chain: { type: 'array', items: DIM_REF, description: 'další odkazy řetězové kóty' },
      orientation: S.enumOf(
        ['vertical', 'horizontal', 'aligned'],
        'směr měření; chybí = podle odkazů (rovnoběžné šikmé čáry kolmo = aligned)',
      ),
      offset: S.number('mm'),
      alignWith: S.id,
      annotationLayerId: S.id,
    },
    ['sectionId', 'a', 'b'],
  ),
  run(model, p, ctx) {
    const given = [p.a, p.b, ...(p.chain ?? [])];
    const { orientation, refs } = settle(model, p.sectionId, given, p.orientation);
    const offset = lineOffset(model, p, refs[0] as SectionDimRef, orientation);
    const layer = sectionAnnotationLayer(model, model.sections[p.sectionId], p.annotationLayerId);
    let m = model;
    const created: Id[] = [];
    const s = sectionOf(model, p.sectionId);
    const first = refs[0] as SectionDimRef;
    for (let i = 1; i < refs.length; i++) {
      const d: SectionDimension = {
        id: ctx.newId(),
        sectionId: p.sectionId,
        orientation,
        a: refs[i - 1] as SectionDimRef,
        b: refs[i] as SectionDimRef,
        offset: chainOffset(model, s, orientation, [first, refs[i - 1] as SectionDimRef], offset),
        annotationLayerId: layer,
        locked: false,
      };
      m = put(m, d);
      created.push(d.id);
    }
    return { model: m, created };
  },
});

export const sectionDimUpdate = defineCommand<{
  dimId: Id;
  offset?: number;
  textShift?: number;
  locked?: boolean;
}>({
  name: 'sectionDim.update',
  label: 'Upravit kótu v řezu',
  description:
    'Posune kótovací čáru (offset v mm) nebo číslo po kótovací čáře (textShift = mm od středu, + doprava a nahoru, ' +
    '0 = zpět doprostřed), nebo zamkne / odemkne kótu. Zamčenou nejde posunout.',
  group: 'Kóta',
  params: S.object(
    { dimId: S.id, offset: S.number('mm'), textShift: S.number('mm od středu'), locked: { type: 'boolean' } },
    ['dimId'],
  ),
  run(model, p) {
    const d = dimOf(model, p.dimId);
    if (d.locked && (p.offset !== undefined || p.textShift !== undefined))
      fail('lock-violation', 'Kóta je zamčená');
    const { textShift: old, ...rest } = d;
    const shift = p.textShift ?? old ?? 0;
    const text = Math.abs(shift) > 1e-6 ? { textShift: shift } : {};
    return {
      model: put(model, { ...rest, ...text, offset: p.offset ?? d.offset, locked: p.locked ?? d.locked }),
    };
  },
});
