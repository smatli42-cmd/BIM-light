// Dotaz na nábytek jako celek (I1c, STAV-interier I1c 4): skříně na míru i volné předměty s označením,
// názvem, rozměry, materiálem, podlažím a místností (podle polohy kusu) – stejné údaje jako výpis nábytku.
import { S } from '../commands/schema.ts';
import { allFurnitureFacts } from '../furniture/facts.ts';
import { sameTypeIds } from '../furniture/type-marks.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;

export const furnitureList = defineQuery<{ storeyId?: string; roomId?: string }, unknown>({
  name: 'furniture.list',
  label: 'Nábytek',
  description:
    'Kusy nábytku (skříně na míru kind = cabinet, volné předměty kind = item): id, označení mark (A01 / N01; ' +
    'stejné skříně mají stejné, přepis furniture.setMark; manualMark = zapsané ručně, číslování ho nechá), ' +
    'sameIds = všechny stejné skříně projektu včetně této (jedno označení, jeden výkres), název, rozměry width / depth / height (mm), materiál, podlaží storeyId, ' +
    'místnost roomId a room („číslo název“, podle středu půdorysu kusu; null = mimo místnosti), center.',
  group: 'Nábytek',
  params: S.object({ storeyId: S.id, roomId: S.id }, []),
  run: (m: Model, p) =>
    allFurnitureFacts(m)
      .filter((f) => (!p.storeyId || f.storeyId === p.storeyId) && (!p.roomId || f.roomId === p.roomId))
      .map((f) => ({
        id: f.id,
        kind: f.kind,
        mark: f.mark,
        ...((m.cabinets[f.id] ?? m.items[f.id])?.manualMark && { manualMark: true }),
        ...(f.kind === 'cabinet' && { sameIds: sameTypeIds(m, f.id) }),
        name: f.name,
        width: r1(f.width),
        depth: r1(f.depth),
        height: r1(f.height),
        material: f.material,
        storeyId: f.storeyId,
        roomId: f.roomId,
        room: f.room || null,
        center: { x: r1(f.center.x), y: r1(f.center.y) },
      })),
});
