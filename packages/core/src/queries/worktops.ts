// Dotaz na pracovní desky (E4e): skříňky, přesahy, spoje, výška a kusy (přířezy) – AI vidí totéž co info box
// a výpis (základ 15).
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { allWorktops, worktopGeometry, worktopJunctionEnds } from '../worktop/geometry.ts';
import { worktopJunctionMarks } from '../worktop/marks.ts';
import { defineQuery } from './types.ts';

const r = (v: number) => Math.round(v);

export const worktopList = defineQuery<{ storeyId?: string; worktopId?: string }, unknown>({
  name: 'worktop.list',
  label: 'Pracovní desky',
  description:
    'Pracovní desky: id, mark, name, cabinetIds, thickness, overhang, joints, materiál; outline = obrys ' +
    'v půdorysu (počítaný ze skříněk, s přesahy), bottom / top = spodní a horní líc nad podlažím (mm), ' +
    'pieces = kusy mezi spoji (index, length × width × thickness – přířez), cutouts = výřezy (střed x, y, ' +
    'rozměr, zaoblení; shape polygon = libovolný tvar s points vůči středu; source = předmět, např. dřez); ' +
    'junctions = spoje v rohu / T (cabinetId, end, kind miter / butt – worktop.setJunction); junctionEnds = konce řad, ' +
    'které jde spojit (cabinetId, end, shape L / T, kind včetně none); junctionMarks = značky spojů ve výkresu ' +
    '(roh / T jednou: index, point, cabinetId, end, other = druhý konec rohu, kind).',
  group: 'Nábytek',
  params: S.object({ storeyId: S.id, worktopId: S.id }, []),
  run: (m: Model, p) =>
    allWorktops(m)
      .filter((w) => (!p.storeyId || w.storeyId === p.storeyId) && (!p.worktopId || w.id === p.worktopId))
      .map((w) => {
        const g = worktopGeometry(m, w);
        const base = m.storeys[w.storeyId]?.elevation ?? 0;
        return {
          ...w,
          material: w.materialId ? (m.materials[w.materialId]?.name ?? null) : null,
          outline: g?.outline.map((o) => o.outer.map((q) => ({ x: r(q.x), y: r(q.y) }))) ?? [],
          bottom: g ? r(g.z0 - base) : null,
          top: g ? r(g.z1 - base) : null,
          junctionEnds: worktopJunctionEnds(m, w),
          junctionMarks: worktopJunctionMarks(m, w).map((k) => ({
            ...k,
            point: { x: r(k.point.x), y: r(k.point.y) },
          })),
          pieces: g?.pieces.map((pc) => ({
            index: pc.index,
            length: pc.length,
            width: pc.width,
            thickness: w.thickness,
          })),
        };
      }),
});
