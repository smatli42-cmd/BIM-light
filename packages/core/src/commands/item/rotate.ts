// Otočit nábytek o 90° (připomínka uživatele 2026-12-12, Revit: mezerník): vybrané předměty a skříně se otočí
// kolem středu společného obdélníku svých půdorysů, jeden krok Zpět. Skříně jen mění polohu a natočení
// (dílce se nepřestavují), předměty bod a natočení; zrcadlení zůstane.
import { boxOutline, cabinetBox, cabinetFrame } from '../../cabinet/frame.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { isWallFixture } from '../../fixture/kind.ts';
import { itemOutline } from '../../item/frame.ts';
import { itemHostId } from '../../item/host-id.ts';
import { betweenOf, faceOf, isUpright } from '../../item/mount-types.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, putCabinet } from '../cabinet/shared.ts';
import { GROUP, itemOf, putItem } from './shared.ts';

interface Params {
  itemIds?: Id[];
  cabinetIds?: Id[];
  clockwise?: boolean;
}

/** Střed obdélníku, který obalí půdorysy všech kusů. */
function pivotOf(m: Model, p: Params): Vec2 {
  const pts: Vec2[] = [
    ...(p.itemIds ?? []).flatMap((id) => itemOutline(m, itemOf(m, id))),
    ...(p.cabinetIds ?? []).flatMap((id) => {
      const c = cabinetOf(m, id);
      return boxOutline(cabinetFrame(m, c), cabinetBox(c));
    }),
  ];
  const xs = pts.map((q) => q.x);
  const ys = pts.map((q) => q.y);
  // Zaokrouhlit na tisíciny mm: šum sinů v obrysu by jinak po čtyřech otočeních posunul kus o 1e-13.
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return { x: r((Math.min(...xs) + Math.max(...xs)) / 2), y: r((Math.min(...ys) + Math.max(...ys)) / 2) };
}

/** Bod otočený o ±90° kolem středu (přesně, bez sinů). */
const turn = (q: Vec2, c: Vec2, cw: boolean): Vec2 => {
  const d = { x: q.x - c.x, y: q.y - c.y };
  return cw ? { x: c.x + d.y, y: c.y - d.x } : { x: c.x - d.y, y: c.y + d.x };
};

/** Úhel ve stupních do rozsahu (−180, 180]. */
const norm = (a: number): number => {
  const r = ((a % 360) + 360) % 360;
  return r > 180 ? r - 360 : r;
};

export const itemRotate90 = defineCommand<Params>({
  name: 'item.rotate90',
  label: 'Otočit nábytek o 90°',
  description:
    'Otočí předměty itemIds a skříně cabinetIds o 90° (výchozí proti směru hodin, clockwise = po směru) ' +
    'kolem středu jejich společného půdorysu – mezerník u vybraného nábytku. Kus na svislé ploše (bok, dvířka, ' +
    'stěna) se otočí v ní, zařizovací předmět u stěny na podlaze (uvolní se z ní, není-li za ním jiná). Jeden krok Zpět.',
  group: GROUP,
  params: S.object(
    {
      itemIds: { type: 'array', items: S.id },
      cabinetIds: { type: 'array', items: S.id },
      clockwise: { type: 'boolean', description: 'po směru hodinových ručiček' },
    },
    [],
  ),
  run(model, p) {
    if (!p.itemIds?.length && !p.cabinetIds?.length) fail('invalid-params', 'zadej itemIds nebo cabinetIds');
    const only = p.itemIds?.every((id) => betweenOf(itemOf(model, id))) && !p.cabinetIds?.length;
    if (only) fail('invalid', 'Panel mezi skříněmi se otáčí jen s nimi – vyber i skříně, nebo ho uvolni');
    const c = pivotOf(model, p);
    const cw = !!p.clockwise;
    const da = cw ? -90 : 90;
    let m = model;
    for (const id of p.itemIds ?? []) {
      const it = itemOf(m, id);
      const face = faceOf(it);
      // Zařizovací předmět u stěny se otáčí na podlaze jako volný kus (navrh-zarizovaci-predmety 6).
      if (face && isUpright(face.side) && !isWallFixture(m, it)) {
        // Kus na svislé ploše se otočí v ní (při pohledu na ni); jede-li s ním skříň, otočí se s ní.
        const host = itemHostId(it);
        if (!host || !p.cabinetIds?.includes(host))
          m = putItem(m, { ...it, mount: { ...face, angle: (((face.angle + da) % 360) + 360) % 360 } });
        continue;
      }
      m = putItem(m, { ...it, point: turn(it.point, c, cw), rotation: norm(it.rotation + da) });
    }
    for (const id of p.cabinetIds ?? []) {
      const k = cabinetOf(m, id);
      m = putCabinet(m, { ...k, position: turn(k.position, c, cw), angle: norm(k.angle + da) });
    }
    return { model: m };
  },
});
