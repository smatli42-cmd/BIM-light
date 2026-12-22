// Umístění výřezu od hran (připomínka uživatele 2026-12-13 / 2): odstup od přední / zadní / levé / pravé hrany
// hostitele nebo od osy skříňky (cutout.place – dočasné kóty a info box) a posun o rozměr v soustavě výřezu
// (cutout.move – šipky v info boxu, AI). Platí i pro výřez podle tvaru; výřez předmětu se ručně nemění.
import { cutoutGaps, cutoutShift, type CutoutSide } from '../../cutout/place.ts';
import type { Cutout } from '../../cutout/types.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { checkCenter } from './cutout.ts';
import { HOST_FIELDS, hostCutouts, putHostCutouts, type CutoutHost } from './host.ts';

const GROUP = 'Nábytek';
type Gap = CutoutSide | 'axis';

function manual(m: Model, p: CutoutHost & { cutoutId: string }): { cs: readonly Cutout[]; c: Cutout } {
  const cs = hostCutouts(m, p);
  const c = cs.find((x) => x.id === p.cutoutId) ?? fail('not-found', `Výřez ${p.cutoutId} neexistuje`);
  if (c.joint) fail('invalid-params', `Výřez ${c.id} patří společnému soklu – změň sokl`);
  if (c.source) fail('invalid-params', `Výřez ${c.id} patří předmětu – posuň předmět`);
  return { cs, c };
}

function shifted(m: Model, p: CutoutHost & { cutoutId: string }, right: number, back: number) {
  const { cs, c } = manual(m, p);
  const v = cutoutShift(m, p, c, right, back);
  const next = { ...c, x: Math.round((c.x + v.x) * 10) / 10, y: Math.round((c.y + v.y) * 10) / 10 };
  checkCenter(m, { ...p, x: next.x, y: next.y });
  return {
    model: putHostCutouts(
      m,
      p,
      cs.map((x) => (x === c ? next : x)),
    ),
  };
}

type PlaceParams = CutoutHost & { cutoutId: string } & Partial<Record<Gap, number>>;
const gap = (d: string) => S.number(d, { minimum: 0, maximum: 10000 });

export const cutoutPlace = defineCommand<PlaceParams>({
  name: 'cutout.place',
  label: 'Umístit výřez od hran',
  description:
    'Posune ruční výřez cutoutId tak, aby jeho hrana měla zadaný odstup (mm) od hrany pracovní desky nebo ' +
    'dílce: front = od přední hrany, back = od zadní, left = od levé, right = od pravé (soustava skříňky pod ' +
    'výřezem: vlevo / vpravo po čele, vpředu = čelo); axis = odstup osy výřezu od osy skříňky pod ním (+ = ' +
    'doprava). Zadej nejvýš jednu hodnotu z front / back a jednu z left / right / axis. Odstupy ukáže dotaz ' +
    'cutout.gaps.',
  group: GROUP,
  examples: [{ worktopId: 'WORKTOP_1', cutoutId: 'v1', front: 80, left: 150 }],
  params: S.object(
    {
      ...HOST_FIELDS,
      cutoutId: { type: 'string', description: 'výřez (v1, v2…)' },
      front: gap('odstup od přední hrany (mm)'),
      back: gap('odstup od zadní hrany (mm)'),
      left: gap('odstup od levé hrany (mm)'),
      right: gap('odstup od pravé hrany (mm)'),
      axis: S.number('odstup osy výřezu od osy skříňky (mm, + doprava)'),
    },
    ['cutoutId'],
  ),
  run(model, p) {
    if (p.front !== undefined && p.back !== undefined) fail('invalid-params', 'Zadej jen front, nebo back');
    if ([p.left, p.right, p.axis].filter((v) => v !== undefined).length > 1)
      fail('invalid-params', 'Zadej jen jedno z left / right / axis');
    const { c } = manual(model, p);
    const now = Object.fromEntries(cutoutGaps(model, p, c).map((g) => [g.side, g.value]));
    const need = (k: Gap) => now[k] ?? fail('invalid-params', `Výřez nemá hranu hostitele na straně ${k}`);
    const back =
      p.front !== undefined ? p.front - need('front') : p.back !== undefined ? need('back') - p.back : 0;
    const right =
      p.left !== undefined
        ? p.left - need('left')
        : p.right !== undefined
          ? need('right') - p.right
          : p.axis !== undefined
            ? p.axis - need('axis')
            : 0;
    return shifted(model, p, right, back);
  },
});

type MoveParams = CutoutHost & { cutoutId: string; right?: number; back?: number };

export const cutoutMove = defineCommand<MoveParams>({
  name: 'cutout.move',
  label: 'Posunout výřez',
  description:
    'Posune ruční výřez cutoutId o rozměr v soustavě výřezu: right = doprava po čele (záporné doleva), back = ' +
    'dozadu (záporné dopředu), mm. Pracovní deska: soustava skříňky pod výřezem; dílec: x po délce, y po šířce.',
  group: GROUP,
  examples: [{ worktopId: 'WORKTOP_1', cutoutId: 'v1', right: 10 }],
  params: S.object(
    {
      ...HOST_FIELDS,
      cutoutId: { type: 'string', description: 'výřez (v1, v2…)' },
      right: S.number('posun doprava (mm, záporný doleva)'),
      back: S.number('posun dozadu (mm, záporný dopředu)'),
    },
    ['cutoutId'],
  ),
  run: (model, p) => shifted(model, p, p.right ?? 0, p.back ?? 0),
});
