// Dotaz pro AI na přesah střechy jen z části skladby (pokyn uživatele 2026-12-01): které vrstvy jdou do
// přesahu a které končí u stěny, hranice přesahu a podbití okapu a štítu (počet a plocha spodního líce).
import { S } from '../commands/schema.ts';
import type { Vec3 } from '../covering/frame.ts';
import type { Model } from '../model/types.ts';
import { layerOverhang } from '../roof-overhang/clips.ts';
import { roofSoffits } from '../roof-overhang/soffit.ts';
import { rafterMaterial, rafterWidth } from '../roof-overhang/rafters.ts';
import { findRoof, roofLayers } from '../roof/queries.ts';
import { fail } from '../commands/types.ts';
import { defineQuery } from './types.ts';

/** Plocha rovinného mnohoúhelníku v prostoru (m²). */
function area(pts: readonly Vec3[]): number {
  let x = 0;
  let y = 0;
  let z = 0;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length] as Vec3;
    x += p.y * q.z - p.z * q.y;
    y += p.z * q.x - p.x * q.z;
    z += p.x * q.y - p.y * q.x;
  });
  return Math.round((Math.hypot(x, y, z) / 2 / 1e6) * 100) / 100;
}

export const roofOverhangQuery = defineQuery<{ roofId: string }, unknown>({
  name: 'roof.overhang',
  label: 'Přesah střechy',
  description:
    'Přesah střechy jen z části skladby: odsazení hranice přesahu od referenční čáry (mm), vrstvy skladby ' +
    'odspodu se skutečným chováním v přesahu (continue = pokračuje, rafters = jen krokve – okap pás dřeva, ' +
    'štít krajní krokev, stop = končí u stěny; auto = true, když je chování podle polohy), materiál krokví ' +
    'v přesahu, šířka krajní krokve (mm) a podbití okapu a štítu (nastavení a tělesa: rovina, plocha ' +
    'spodního líce v m²).',
  group: 'Střecha',
  params: S.object({ roofId: S.id }, ['roofId']),
  run(m: Model, p) {
    const roof = findRoof(m, p.roofId) ?? fail('not-found', `Střecha ${p.roofId} neexistuje`);
    const o = m.roofTypes[roof.typeId]?.overhang ?? null;
    const layers = roofLayers(m, roof);
    return {
      roofId: roof.id,
      offset: o?.offset ?? 0,
      rafterWidth: rafterWidth(m, roof),
      eave: o?.eave ?? null,
      gable: o?.gable ?? null,
      layers: layers.map((l, i) => ({
        index: i,
        material: m.materials[l.materialId]?.name ?? l.materialId,
        overhang: layerOverhang(layers, i, m.materials),
        auto: !l.overhang,
        ...(layerOverhang(layers, i, m.materials) === 'rafters' && {
          rafterMaterial: m.materials[rafterMaterial(m, l)]?.name ?? rafterMaterial(m, l),
        }),
      })),
      soffits: roofSoffits(m, roof).map((s) => ({ plane: s.plane, kind: s.soffit, area: area(s.bottom) })),
    };
  },
});
