// Řada a mřížka stejných panelů jedním krokem Zpět (STAV-nabytek-atyp / panel 6): vodorovná řada na bok, čtyři panely
// na dvířka, souměrně podle osy plochy. Kusy jsou samostatné, každý jde dál upravit nebo smazat.
import type { Id } from '../../ids/index.ts';
import { arraySpots, type ArraySpec } from '../../item/face-array.ts';
import { facePose } from '../../item/face-frame.ts';
import { faceExtent } from '../../item/face-edges.ts';
import { itemTemplateOf } from '../../item/frame.ts';
import { faceOf, type FaceMount } from '../../item/mount-types.ts';
import { typeTemplate } from '../../item/template-for.ts';
import type { Item } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { checkedParams, GROUP, itemOf, itemTypeOf, putItem } from './shared.ts';

/** Nejvíc kusů jedné řady – víc je spíš překlep. */
const MAX_PIECES = 200;

const pair = (description: string): JsonSchema => ({
  ...{ type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description },
});

export const ARRAY_FIELDS = {
  cols: { type: 'integer', minimum: 1, description: 'počet vedle sebe, výchozí 1' },
  rows: { type: 'integer', minimum: 1, description: 'počet nad sebou, výchozí 1' },
  pitch: pair('rozteč středů [vodorovně, svisle] (mm)'),
  gap: pair('mezera mezi kusy [vodorovně, svisle] (mm); bez pitch i gap stejné mezery po celé ploše'),
  centred: { type: 'boolean', description: 'souměrně podle osy plochy (výchozí); false = dál od kusu' },
  mirror: { type: 'boolean', description: 'kusy vpravo od osy řady zrcadlově' },
} as const satisfies Readonly<Record<string, JsonSchema>>;

/** Mezera, kterou mají dva sousední středy při velikosti pole `size`. */
const gapOf = (a: number | undefined, b: number | undefined, size: number) =>
  a === undefined || b === undefined ? undefined : Math.round((Math.abs(b - a) - size) * 100) / 100;

/** Panel s řadou v jednom kusu (maketa menu nábytku 4.9): počet polí a mezera jsou jeho parametry. */
function inOne(m: Model, item: Item, face: FaceMount, s: ArraySpec): Model {
  if (face.angle % 90) fail('invalid', 'Řada jde jen z rovného panelu – otoč ho až potom');
  if (s.mirror)
    fail('invalid-params', 'mirror: pole jednoho panelu jsou stejná – zrcadlí se jen samostatné kusy');
  const t = typeTemplate(m, itemTypeOf(m, item.typeId));
  const it: Item = { ...item, params: { ...item.params, cols: 1, rows: 1 } };
  const [cols, rows] = [s.cols ?? 1, s.rows ?? 1];
  if (cols * rows < 2 && !s.fill) fail('invalid-params', 'cols, rows: řada potřebuje aspoň dvě pole');
  const spots = arraySpots(m, it, face, s);
  if (typeof spots === 'string') return fail('invalid', `Řada na plochu nejde: ${spots}`);
  const x = faceExtent(m, it, face) ?? fail('invalid', 'Plocha neexistuje');
  const [a, b, up] = [spots[0], spots[1], spots[cols]];
  const gaps = [
    cols > 1 ? gapOf(a?.mount.u, b?.mount.u, x.w) : undefined,
    gapOf(a?.mount.v, up?.mount.v, x.h),
  ].filter((g): g is number => g !== undefined);
  const free = !s.gap && !s.pitch;
  if (!free && Math.max(...gaps, 0) - Math.min(...gaps) > 0.1)
    fail('invalid-params', 'gap, pitch: panel má mezi poli jednu mezeru – zadej vodorovně i svisle stejnou');
  const gap = gaps.length ? Math.min(...gaps) : Number(it.params['gap'] ?? 0);
  const turned = face.angle % 180 !== 0;
  // Směry řady platí při pohledu na plochu; u panelu otočeného o čtvrt otáčky jsou jeho pole naopak.
  const params = checkedParams(t, it.params, {
    ...(turned ? { cols: rows, rows: cols } : { cols, rows }),
    gap,
  });
  const last = spots[spots.length - 1];
  const mid = (k: 'u' | 'v') => ((a?.mount[k] ?? 0) + (last?.mount[k] ?? 0)) / 2;
  const next: Item = { ...it, params, mount: { ...face, u: mid('u'), v: mid('v') } };
  const pose =
    facePose(m, next, next.mount as FaceMount) ??
    fail('invalid', 'Řada by vyšla mimo plochu – zmenši počet nebo pole');
  return putItem(m, { ...next, ...pose });
}

/** Rozmístí kus na ploše do řady nebo mřížky; vrátí i id nových kusů. */
export function arrayed(
  m: Model,
  it: Item,
  s: ArraySpec,
  ctx: CommandContext,
): { model: Model; created: Id[] } {
  const face = faceOf(it);
  if (!face && it.mount?.kind === 'between')
    return fail('invalid', 'Panel mezi skříněmi dělí na pole jeho počet: item.update › params { cols }');
  if (!face)
    return fail(
      'invalid',
      'Řada jde jen z kusu na ploše – nejdřív ho ulož (item.update › mount { kind: "face" })',
    );
  const t = itemTemplateOf(m, it);
  if (t?.panel?.grid) return { model: inOne(m, it, face, s), created: [] };
  const n = (s.cols ?? 1) * (s.rows ?? 1);
  if (n < 2 && !s.fill) fail('invalid-params', 'cols, rows: řada potřebuje aspoň dva kusy');
  if (n > MAX_PIECES) fail('invalid-params', `cols × rows: ${n} kusů je moc (nejvýš ${MAX_PIECES})`);
  const spots = arraySpots(m, it, face, s);
  if (typeof spots === 'string') return fail('invalid', `Řada na plochu nejde: ${spots}`);
  const created: Id[] = [];
  let out = m;
  spots.forEach((spot, i) => {
    const id = i ? ctx.newId() : it.id;
    const pose = facePose(m, { ...it, ...spot }, spot.mount);
    if (!pose) fail('invalid', `Kus ${i + 1} řady by vyšel mimo plochu – zmenši počet, rozteč nebo kus`);
    if (i) created.push(id);
    // Stejné panely dostanou stejné označení po příkazu, ostatní kusy další volné.
    const { mark: _m, ...copy } = it;
    out = putItem(out, { ...(i ? copy : it), id, ...pose, ...spot });
  });
  return { model: out, created };
}

export const itemArray = defineCommand<ArraySpec & { itemId: Id }>({
  name: 'item.array',
  label: 'Řada předmětů na ploše',
  description:
    'Z kusu na ploše (item.place s mount face) udělá řadu nebo mřížku stejných kusů na téže ploše: cols × rows, ' +
    'rozteč středů pitch nebo mezera gap (bez nich stejné mezery po celé ploše). Směr s víc kusy je souměrný ' +
    'podle osy plochy (centred false = pokračuje od kusu doprava a nahoru), druhý směr zůstane, kde kus je. ' +
    'Směry při pohledu na plochu. Čalouněný panel (cushionPanel) zůstane jeden kus s počtem polí cols a rows ' +
    'a mezerou gap v parametrech – počet pak mění item.update › params. Ostatní šablony: samostatné kusy. Vrací id nových kusů; jeden krok Zpět. Při vložení totéž umí item.place › array.',
  group: GROUP,
  examples: [{ itemId: 'ITEM_ID', cols: 2, rows: 2, gap: [20, 20] }],
  params: S.object({ itemId: S.id, ...ARRAY_FIELDS }, ['itemId']),
  run(model, { itemId, ...s }, ctx) {
    return arrayed(model, itemOf(model, itemId), s, ctx);
  },
});
