// Řada a mřížka stejných panelů jedním krokem Zpět (STAV-nabytek-atyp / panel 6): vodorovná řada na bok, čtyři panely
// na dvířka, souměrně podle osy plochy. Kusy jsou samostatné, každý jde dál upravit nebo smazat.
import type { Id } from '../../ids/index.ts';
import { arraySpots, type ArraySpec } from '../../item/face-array.ts';
import { facePose } from '../../item/face-frame.ts';
import { faceOf } from '../../item/mount-types.ts';
import type { Item } from '../../item/types.ts';
import type { Model } from '../../model/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { GROUP, itemOf, putItem } from './shared.ts';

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

/** Rozmístí kus na ploše do řady nebo mřížky; vrátí i id nových kusů. */
export function arrayed(
  m: Model,
  it: Item,
  s: ArraySpec,
  ctx: CommandContext,
): { model: Model; created: Id[] } {
  const face = faceOf(it);
  if (!face)
    return fail(
      'invalid',
      'Řada jde jen z kusu na ploše – nejdřív ho ulož (item.update › mount { kind: "face" })',
    );
  const n = (s.cols ?? 1) * (s.rows ?? 1);
  if (n < 2) fail('invalid-params', 'cols, rows: řada potřebuje aspoň dva kusy');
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
    'Směry při pohledu na plochu. Vrací id nových kusů; jeden krok Zpět. Při vložení totéž umí item.place › array.',
  group: GROUP,
  examples: [{ itemId: 'ITEM_ID', cols: 2, rows: 2, gap: [20, 20] }],
  params: S.object({ itemId: S.id, ...ARRAY_FIELDS }, ['itemId']),
  run(model, { itemId, ...s }, ctx) {
    return arrayed(model, itemOf(model, itemId), s, ctx);
  },
});
