// Spoj pracovní desky v rohu a v T (E4f / 2, STAV-nabytek-e4f Rozhodl Code 4–6): uložený vztah konce řady
// skříněk k druhé řadě – pokos (jen v rohu do L) nebo na tupo (řada skříňky končí na hraně druhé řady, ta jde
// rohem celá). Jeden roh = jeden spoj; nový spoj téhož rohu nahradí starý, kind none ho zruší (roh jeden kus).
import type { Id } from '../../ids/index.ts';
import { worktopCabinets } from '../../worktop/geometry.ts';
import { resolveJunction } from '../../worktop/junctions.ts';
import { runs, type Run } from '../../worktop/runs.ts';
import type { WorktopJunction } from '../../worktop/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { GROUP, putWorktop, worktopOf } from './shared.ts';

interface Params {
  worktopId: Id;
  cabinetId: Id;
  end: WorktopJunction['end'];
  kind: WorktopJunction['kind'] | 'none';
}

const samePair = (a: { run: Run; other: Run }, b: { run: Run; other: Run }) =>
  (a.run === b.run && a.other === b.other) || (a.run === b.other && a.other === b.run);

export const worktopSetJunction = defineCommand<Params>({
  name: 'worktop.setJunction',
  label: 'Spoj desky v rohu',
  description:
    'Nábytek: spoj pracovní desky v rohu kuchyně do L nebo v T. cabinetId = skříňka řady, jejíž konec ' +
    'se napojuje; end = start (levý konec řady při pohledu zepředu) / end (pravý); kind = miter (pokos ' +
    'od vnitřního k vnějšímu rohu, jen roh do L), butt (na tupo: tato řada končí na hraně druhé, druhá ' +
    'jde rohem celá; v T jediná možnost), none = zrušit (roh jeden kus). Deska se ve spoji dělí na kusy ' +
    '(worktop.list › pieces, junctions). Spoj jde se skříňkami.',
  group: GROUP,
  examples: [{ worktopId: 'WORKTOP_1', cabinetId: 'CABINET_4', end: 'start', kind: 'miter' }],
  params: S.object(
    {
      worktopId: S.id,
      cabinetId: S.id,
      end: S.enumOf(['start', 'end'], 'konec řady skříňky (start = levý při pohledu zepředu)'),
      kind: S.enumOf(['miter', 'butt', 'none'], 'miter = pokos, butt = na tupo, none = bez spoje'),
    },
    ['worktopId', 'cabinetId', 'end', 'kind'],
  ),
  run(model, p) {
    const w = worktopOf(model, p.worktopId);
    if (!w.cabinetIds.includes(p.cabinetId))
      fail('invalid-params', `cabinetId: skříň ${p.cabinetId} není pod deskou ${w.mark}`);
    const rs = runs(model, worktopCabinets(model, w));
    const kind = p.kind === 'none' ? 'butt' : p.kind;
    const j = resolveJunction(rs, { cabinetId: p.cabinetId, end: p.end, kind });
    if (!j)
      fail(
        'invalid-params',
        `end: konec ${p.end} řady skříně ${p.cabinetId} je volný – nenaráží na jinou řadu desky`,
      );
    if (p.kind === 'miter' && j.shape === 'T')
      fail('invalid-params', 'kind: pokos jde jen v rohu do L; v T řada končí na hraně druhé – použij butt');
    const keep = (w.junctions ?? []).filter((x) => {
      const r = resolveJunction(rs, x);
      return !r || !samePair(r, j);
    });
    const junctions =
      p.kind === 'none' ? keep : [...keep, { cabinetId: p.cabinetId, end: p.end, kind: p.kind }];
    const { junctions: _old, ...plain } = w;
    return { model: putWorktop(model, junctions.length ? { ...plain, junctions } : plain) };
  },
});
