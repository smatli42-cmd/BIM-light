// Dotaz pro AI na napojení stropů na střechu (pokyn uživatele 2026-12-01): které vrstvy jsou společné, nad
// jakou výškou má střecha jen zbylé vrstvy (zúžená skladba) a kam strop po napojení sahá.
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { findRoof, roofLayers } from '../roof/queries.ts';
import { slabRoofJoints } from '../slab-roof/joint.ts';
import { ceilingLayers } from '../slab-roof/solids.ts';
import { allSlabs } from '../slab/queries.ts';
import type { Slab } from '../slab/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

function row(m: Model, s: Slab) {
  const roof = findRoof(m, s.roofJoin?.roofId);
  const joints = slabRoofJoints(m, s);
  const layers = roof ? roofLayers(m, roof) : [];
  const shared = joints[0]?.shared ?? 0;
  const name = (id: string) => m.materials[id]?.name ?? id;
  const bottom = (ceilingLayers(m, s)[0]?.bottom ?? []).flatMap((p) => p.outer);
  const xs = bottom.map((p) => p.x);
  const ys = bottom.map((p) => p.y);
  return {
    slabId: s.id,
    roofId: s.roofJoin?.roofId ?? null,
    valid: !!roof && joints.length > 0,
    planes: joints.map((j) => ({ plane: j.plane, zoneZ: r1(j.zoneZ) })),
    sharedLayers: layers.slice(0, shared).map((l) => name(l.materialId)),
    /** Vrstvy střechy nad stropem (zúžená skladba, odspodu). */
    roofLayersAbove: layers.slice(shared).map((l) => name(l.materialId)),
    /** Rozměr spodního líce stropu po napojení (obálka v půdorysu, mm). */
    bottomExtent: xs.length
      ? {
          minX: r1(Math.min(...xs)),
          maxX: r1(Math.max(...xs)),
          minY: r1(Math.min(...ys)),
          maxY: r1(Math.max(...ys)),
        }
      : null,
  };
}

export const slabRoofJoins = defineQuery<{ slabId?: string }, unknown>({
  name: 'slab.roofJoins',
  label: 'Napojení stropů na střechu',
  description:
    'Stropy napojené na šikmou střechu (slab.joinRoof): střecha, roviny a výška zóny (zoneZ, mm nad ±0 – nad ní ' +
    'má střecha jen zbylé vrstvy), společné vrstvy, vrstvy střechy nad stropem a obálka spodního líce stropu.',
  group: 'Deska',
  params: S.object({ slabId: S.id }, []),
  run: (m, p) =>
    allSlabs(m)
      .filter((s) => s.roofJoin && (!p.slabId || s.id === p.slabId))
      .map((s) => row(m, s)),
});
