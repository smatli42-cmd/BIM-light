// Ohýbané desky a lamely skříně pro AI (atyp A3d, navrh-atyp-a3d kap. 4): stejná čísla jako výpis dílců –
// kusy (rovný / ohýbaný), délky po líci dráhy i obou lících, R, úhel, hlášky; lamely počet, délka, skutečná
// rozteč, bm, podklad, nákup, mezera vpředu na vyduté ploše.
import { BEND_NAMES, bendLimit, bentPath, bentPieces } from '../cabinet/bent-board.ts';
import { slatLayoutOf, slatSupply } from '../cabinet/slat-clad.ts';
import { pathTotal } from '../geometry/bulge-path.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

export const cabinetBentBoards = defineQuery<{ cabinetId: string }, unknown>({
  name: 'cabinet.bentBoards',
  label: 'Ohýbané desky',
  description:
    'Ohýbané desky skříně (A3d): dráha (path, arcs, follow = podle obrysu dílce), z, height, thickness, face, ' +
    'bend (druh, vrstvy, mez poloměru), délka dráhy a kusy – kind straight / bent, length po líci dráhy, outer / ' +
    'inner po lících, radius, angle (°), minFaceRadius, materialId, warnings (poloměr pod mezí, formát desky).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run(m: Model, p) {
    const c = m.cabinets?.[p.cabinetId];
    if (!c) return null;
    return (c.bentBoards ?? []).map((b) => ({
      ...b,
      bendName: BEND_NAMES[b.bend.kind],
      minRadius: bendLimit(b),
      length: r1(pathTotal(bentPath(c, b))),
      pieces: bentPieces(c, b),
    }));
  },
});

export const cabinetSlats = defineQuery<{ cabinetId: string }, unknown>({
  name: 'cabinet.slats',
  label: 'Lamelové obklady',
  description:
    'Lamelové obklady skříně (A3d): hostitel, profil, layout; count = počet lamel, length = délka lamely, pitch = ' +
    'skutečná rozteč po líci podkladu, runMeters = běžné metry, backingLength (mm) a backingArea (m²), supply ' +
    'text nákupu, frontGap = nejmenší mezera vpředu na vyduté ploše (mm), warnings.',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, ['cabinetId']),
  run(m: Model, p) {
    const c = m.cabinets?.[p.cabinetId];
    if (!c) return null;
    return (c.slatClads ?? []).map((s) => {
      const r = slatLayoutOf(m, c, s);
      const n = r?.positions.length ?? 0;
      return {
        ...s,
        profile: m.profiles[s.profileId]?.name ?? '',
        count: n,
        length: s.height,
        pitch: r?.pitch ?? 0,
        runMeters: Math.round((n * s.height) / 100) / 10,
        backingLength: r ? r1(r.backingLength) : 0,
        backingArea: r && s.backing ? Math.round((r.backingLength * s.height) / 1e4) / 100 : 0,
        supply: r ? slatSupply(r, s) : '',
        frontGap: r?.frontGap ?? null,
        warnings: r?.warnings ?? ['hostitel nebo profil chybí'],
      };
    });
  },
});
