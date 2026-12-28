// Společné části příkazů zábradlí (S3): popis úseků trasy a polí instance pro AI, kontrola proti projektu.
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model, Status, VariantRef } from '../../model/types.ts';
import { STATUSES } from '../../model/types.ts';
import { railingGeometry } from '../../railing/geometry.ts';
import { ensureRailingRules, ensureRailingTypes } from '../../railing/library.ts';
import { RAILING_SIDES, type Railing, type RailingSegment } from '../../railing/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const GROUP = 'Zábradlí';

export const SEGMENT: JsonSchema = {
  oneOf: [
    S.object(
      {
        kind: S.enumOf(['stair'], 'strana schodiště'),
        stairId: S.id,
        side: S.enumOf(RAILING_SIDES, 'strana ve směru výstupu'),
      },
      ['kind', 'stairId', 'side'],
    ),
    S.object(
      {
        kind: S.enumOf(['slab-edge'], 'hrana desky'),
        slabId: S.id,
        from: { type: 'integer', minimum: 0, description: 'první vrchol obrysu (index)' },
        to: { type: 'integer', minimum: 0, description: 'poslední vrchol obrysu (index); = from → dokola' },
      },
      ['kind', 'slabId', 'from', 'to'],
    ),
    S.object(
      {
        kind: S.enumOf(['free'], 'volná lomená čára'),
        points: { type: 'array', items: S.point, minItems: 2 },
      },
      ['kind', 'points'],
    ),
  ],
  description:
    'úsek trasy: stair (strana left / right schodiště stairId – souvisle přes ramena a podesty), slab-edge ' +
    '(hrana obrysu desky slabId od vrcholu from po vrchol to proti směru hodinových ručiček), free (body points)',
};

export interface RailingFields {
  typeId?: Id;
  offset?: number;
  baseOffset?: number;
  height?: number | null;
  status?: Status;
  extensionStart?: number | null;
  extensionEnd?: number | null;
  extendStart?: number;
  extendEnd?: number;
}

const EXT = (end: string) => ({
  oneOf: [S.number(`přesah madla na ${end} (mm)`, { minimum: 0 }), { type: 'null' as const }],
  description: `přesah madla na ${end} (mm, vodorovně); null = z typu (jen na konci na rameni schodiště)`,
});

export const RAILING_FIELDS: Record<string, JsonSchema> = {
  typeId: { ...S.id, description: 'typ zábradlí (railingType.list); chybí = „Ocel – svislé pruty“' },
  offset: S.number('odsazení osy od okraje hostitele dovnitř (mm), výchozí 50'),
  baseOffset: S.number('spodek volného úseku nad podlažím (mm), výchozí 0'),
  height: {
    oneOf: [S.number('výška madla (mm)', { minimum: 300 }), { type: 'null' }],
    description: 'výška madla nad nášlapem / přední hranou stupně; null = podle ČSN 74 3305 z volné hloubky',
  },
  status: S.enumOf(STATUSES, 'stav: existing / demolished / new'),
  extensionStart: EXT('začátku'),
  extensionEnd: EXT('konci'),
  extendStart: S.number('prodloužení (+) / zkrácení (−) trasy na začátku (mm po trase), výchozí 0'),
  extendEnd: S.number('prodloužení (+) / zkrácení (−) trasy na konci (mm po trase), výchozí 0'),
};

export const railingOf = (m: Model, id: Id): Railing =>
  m.railings?.[id] ?? fail('not-found', `Zábradlí ${id} neexistuje`);

/** Úseky z parametrů (kopie bodů). */
export const segmentsFrom = (list: readonly RailingSegment[]): RailingSegment[] =>
  list.map((s) =>
    s.kind === 'free' ? { kind: 'free', points: s.points.map((p) => ({ x: p.x, y: p.y })) } : { ...s },
  );

/** Zkontroluje zábradlí proti projektu; chyba = fail. */
export function checkRailing(m: Model, r: Railing): Railing {
  if (!m.storeys[r.storeyId]) fail('not-found', `Podlaží ${r.storeyId} neexistuje`);
  const g = railingGeometry(m, r);
  if (typeof g === 'string') fail('invalid', g);
  return r;
}

/** Podlaží prvku, na kterém úsek stojí (schodiště, deska); volný úsek ho nemá. */
function hostStorey(m: Model, s: RailingSegment): Id | undefined {
  if (s.kind === 'stair') return m.stairs?.[s.stairId]?.storeyId;
  const slab = s.kind === 'slab-edge' ? m.elements[s.slabId] : undefined;
  return slab?.category === 'slab' ? slab.storeyId : undefined;
}

/** Zábradlí na schodišti a desce patří podlaží hostitele; jinam ho samotné přepsat nejde (nález 25-2). */
export function checkHostStorey(m: Model, r: Railing): void {
  const hosts = r.segments.flatMap((s) => hostStorey(m, s) ?? []);
  if (hosts.length && !hosts.includes(r.storeyId))
    fail(
      'invalid',
      'Zábradlí stojí na schodišti nebo desce jiného podlaží – přesuň hostitele, zábradlí jde s ním',
    );
}

/** Podlaží zábradlí z prvního hostitele (schodiště, deska), jinak zadané. */
export function storeyOf(m: Model, segs: readonly RailingSegment[], given?: Id): Id {
  if (given) return given;
  for (const s of segs) {
    const id = hostStorey(m, s);
    if (id) return id;
  }
  return fail('invalid-params', 'storeyId: volné zábradlí potřebuje podlaží');
}

/** Nové zábradlí zapsané do modelu (s typy a pravidly z knihovny, když chybí). */
export function createRailing(
  model: Model,
  p: RailingFields & { segments: RailingSegment[]; storeyId?: Id },
  newId: IdGenerator,
  variant: VariantRef,
): { model: Model; id: Id } {
  const t = p.typeId ? { model, typeId: p.typeId } : ensureRailingTypes(model, newId);
  if (!t.model.railingTypes?.[t.typeId]) fail('not-found', `Typ zábradlí ${t.typeId} neexistuje`);
  const rules = ensureRailingRules(t.model, newId);
  const segments = segmentsFrom(p.segments);
  const r: Railing = {
    id: newId(),
    ifcClass: 'IfcRailing',
    category: 'railing',
    discipline: 'architecture',
    status: p.status ?? 'new',
    variant,
    storeyId: storeyOf(rules.model, segments, p.storeyId),
    typeId: t.typeId,
    segments,
    offset: p.offset ?? 50,
    baseOffset: p.baseOffset ?? 0,
    height: p.height ?? null,
    rulesId: rules.rulesId,
    extensionStart: p.extensionStart ?? null,
    extensionEnd: p.extensionEnd ?? null,
    extendStart: p.extendStart ?? 0,
    extendEnd: p.extendEnd ?? 0,
  };
  checkRailing(rules.model, r);
  return { model: { ...rules.model, railings: { ...rules.model.railings, [r.id]: r } }, id: r.id };
}
