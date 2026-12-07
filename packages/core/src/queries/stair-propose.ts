// Dotaz stair.propose (navrh-schodiste-ai-2 část 3, varianta A „prostor“; etapa K3): program navrhne 3–5 tvarů
// schodiště pro prostor – výpočet v stair/propose.ts. Jen dotaz: nic nezapisuje, vrací hotová volání.
import { S } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roomGeometry } from '../room/geometry.ts';
import { ARC_SHAPES, STAIR_SHAPES, type StairShape } from '../stair/presets.ts';
import { proposeStairs } from '../stair/propose.ts';
import { polygonArea } from '../stair/step-outline.ts';
import { defineQuery } from './types.ts';

interface Params {
  storeyId?: string;
  space?: Vec2[];
  roomId?: string;
  start?: Vec2;
  end?: Vec2;
  height?: number;
  width?: number;
  typeId?: string;
  shapes?: StairShape[];
  variants?: number;
}

/** Výchozí tvary: všechny předvolby kromě trojramenného (to jen na přání). */
// Trojramenné a tvary po oblouku jen na přání (shapes) – vkládání do rohů prostoru počítá s pravoúhlou stopou.
const DEFAULT_SHAPES = STAIR_SHAPES.filter((s) => s !== 'three-run' && !ARC_SHAPES.includes(s));

function spaceOf(m: Model, p: Params): { storeyId: string; space: Vec2[] } {
  if (p.roomId) {
    const r =
      m.rooms[p.roomId] ?? fail('not-found', `Místnost ${p.roomId} neexistuje (stair.context › rooms)`);
    const g = roomGeometry(m, r);
    if (g.outline.length < 3) fail('invalid', `Místnost ${r.number} není uzavřená – zadejte space`);
    return { storeyId: p.storeyId ?? r.storeyId, space: [...g.outline] };
  }
  if (!p.space || p.space.length < 3)
    fail('invalid-params', 'Zadejte space (obrys prostoru, aspoň 3 body) nebo roomId');
  if (!p.storeyId) fail('invalid-params', 'U space zadejte storeyId (podlaží nástupu)');
  const space = polygonArea(p.space) < 0 ? [...p.space].reverse() : p.space;
  return { storeyId: p.storeyId, space };
}

export const stairPropose = defineQuery<Params, unknown>({
  name: 'stair.propose',
  label: 'Návrh tvaru schodiště z prostoru',
  description:
    'Varianta A „prostor“: program navrhne tvar schodiště. Zadejte obrys prostoru space (body v mm, ' +
    'storeyId = podlaží nástupu) nebo roomId (obrys místnosti), volitelně start = střed nástupu (jinak se ' +
    'zkusí rohy prostoru), end = kam má vést výstup (bližší výstup dřív), height (mm, jinak do podlaží nad), ' +
    'width (šířka ramene, výchozí 1000), typeId, shapes (předvolby k vyzkoušení, výchozí všechny kromě ' +
    'three-run) a variants (3–5, výchozí 4). Zkusí předvolby ve čtyřech směrech podél stěn prostoru, nechá ' +
    'jen ty, které se do prostoru vejdou, nanečisto je založí a zkontroluje (ČSN, podchodná výška, kolize). ' +
    'Vrací variants (nejvýš jedna na tvar: name, label n × h/b, risers, riser, tread, slope, size délka × ' +
    'šířka, area m², start, end, ok, findings) a create = hotové volání stair.create se stopou po zónách (footprint). ' +
    'Nic nezapisuje; vybranou variantu založíte jejím voláním create a doladíte zónami.',
  group: 'Schodiště',
  params: S.object(
    {
      storeyId: S.id,
      space: { type: 'array', items: S.point, minItems: 3, description: 'obrys prostoru (mm)' },
      roomId: { ...S.id, description: 'místnost, jejíž obrys je prostor' },
      start: { ...S.point, description: 'střed nástupu (první podstupnice)' },
      end: { ...S.point, description: 'kam má vést výstup' },
      height: S.number('výška schodiště (mm); chybí = do podlaží nad', { exclusiveMinimum: 0 }),
      width: S.number('šířka ramene (mm), výchozí 1000', { minimum: 300 }),
      typeId: S.id,
      shapes: { type: 'array', items: S.enumOf(STAIR_SHAPES, 'tvar'), description: 'tvary k vyzkoušení' },
      variants: S.number('počet variant (3–5, výchozí 4)', { minimum: 1, maximum: 5 }),
    },
    [],
  ),
  examples: [
    { roomId: 'ROOM_ID', end: { x: 2400, y: 4800 } },
    {
      storeyId: 'STOREY_ID',
      space: [
        { x: 0, y: 0 },
        { x: 2600, y: 0 },
        { x: 2600, y: 5200 },
        { x: 0, y: 5200 },
      ],
      width: 1000,
    },
    {
      storeyId: 'STOREY_ID',
      space: [
        { x: 0, y: 0 },
        { x: 3600, y: 0 },
        { x: 3600, y: 3600 },
      ],
      shapes: ['L-landing'],
    },
  ],
  run(m: Model, p) {
    const { storeyId, space } = spaceOf(m, p);
    if (!m.storeys[storeyId]) fail('not-found', `Podlaží ${storeyId} neexistuje (project.summary)`);
    const r = proposeStairs(m, {
      storeyId,
      space,
      ...(p.start && { start: p.start }),
      ...(p.end && { end: p.end }),
      ...(p.height !== undefined && { height: p.height }),
      ...(p.width !== undefined && { width: p.width }),
      ...(p.typeId && { typeId: p.typeId }),
      shapes: p.shapes?.length ? p.shapes : DEFAULT_SHAPES,
      variants: Math.min(5, Math.max(1, Math.round(p.variants ?? 4))),
    });
    return {
      space: { points: space.length, area: Math.round(Math.abs(polygonArea(space)) / 1e4) / 100 },
      variants: r.variants,
      ...(!r.variants.length && {
        hint: 'žádný tvar se do prostoru nevešel – zkuste menší šířku, jiný tvar, nebo zadejte zóny ručně',
      }),
    };
  },
});
