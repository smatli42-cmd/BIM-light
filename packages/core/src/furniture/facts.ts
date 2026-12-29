// Údaje kusu nábytku pro výpis, dotaz a popisku (I1c, STAV-interier I1c 4): označení, název, rozměry,
// materiál / dekor, podlaží a místnost. Místnost = ta na stejném podlaží, do jejíhož obrysu (mimo ostrovy)
// padne střed půdorysu kusu – jako Room u Furniture v Revitu (bod místnosti rodiny).
import { boxOutline, cabinetBox, cabinetFrame } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemShape, itemOutline, itemTemplateOf, ownShape } from '../item/frame.ts';
import type { Item } from '../item/types.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import type { RoomGeometry } from '../room/geometry.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { panelRows } from './panel-rows.ts';
import { furnitureMarks, furniturePieces, type PieceKind } from './marks.ts';

export interface FurnitureFacts {
  readonly id: Id;
  readonly kind: PieceKind;
  readonly mark: string;
  readonly name: string;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  /** Rozměry „š × h × v“ v mm. */
  readonly size: string;
  readonly material: string;
  readonly storeyId: Id;
  readonly storey: string;
  readonly roomId: Id | null;
  /** Místnost „číslo název“; mimo místnosti ''. */
  readonly room: string;
  /** Střed půdorysu (bod, podle kterého se hledá místnost). */
  readonly center: Vec2;
  readonly outline: readonly Vec2[];
  /** Samostatný čalouněný panel: vzor, deska, pěna a čistá plocha potahu (m²). */
  readonly upholstery?: { readonly text: string; readonly area: number };
}

const centroid = (pts: readonly Vec2[], fallback: Vec2): Vec2 =>
  pts.length
    ? {
        x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
        y: pts.reduce((s, p) => s + p.y, 0) / pts.length,
      }
    : fallback;

const matName = (m: Model, id: Id | null | undefined) => (id ? (m.materials[id]?.name ?? '') : '');

/** Údaje kusu bez polohy v místnosti. */
interface PieceBase extends Pick<
  FurnitureFacts,
  'name' | 'width' | 'depth' | 'height' | 'material' | 'outline' | 'upholstery'
> {
  readonly at: Vec2;
}

function cabinetBase(m: Model, c: Cabinet): PieceBase {
  const k = cabinetBox(c);
  const outline = boxOutline(cabinetFrame(m, c), k);
  const r = c.roles.carcass;
  const mat = matName(m, r?.materialId);
  const decor = r?.decor ?? '';
  const material =
    mat && decor && mat.toLowerCase() !== decor.toLowerCase() ? `${mat}, ${decor}` : mat || decor;
  return { name: c.name, width: k.dx, depth: k.dy, height: k.dz, material, outline, at: c.position };
}

function itemBase(m: Model, it: Item): PieceBase {
  const t = m.itemTypes?.[it.typeId];
  // Panel se uvádí ve vlastních mírách šířka × výška × tloušťka, ať leží jakkoli – jinak by se stejné nesečetly.
  const own = itemTemplateOf(m, it)?.panel ? ownShape(m, it) : null;
  const s = own ? { width: own.width, depth: own.height, height: own.depth } : itemShape(m, it);
  const [soft] = own ? panelRows(m, [it]) : [];
  const mats = Object.values(t?.materials ?? {}).flatMap((id) =>
    id && matName(m, id) ? [matName(m, id)] : [],
  );
  return {
    name: t?.name ?? '',
    width: s?.width ?? 0,
    depth: s?.depth ?? 0,
    height: s?.height ?? 0,
    material: [...new Set(mats)].join(', '),
    outline: itemOutline(m, it),
    at: it.point,
    ...(soft && {
      upholstery: { text: soft.count > 1 ? `${soft.count} × ${soft.about}` : soft.about, area: soft.area },
    }),
  };
}

/** Místnost pod bodem na podlaží (první z místností hlavního modelu v pořadí projektu). */
export function roomAt(m: Model, geo: ReadonlyMap<Id, RoomGeometry>, p: Vec2): Id | null {
  // Bouraná místnost jen tam, kde na jejím místě není jiná.
  let gone: Id | null = null;
  for (const [id, g] of geo) {
    const room = m.rooms[id];
    if (g.state !== 'ok' || room?.variant.kind !== 'main') continue;
    if (!pointInPolygon(p, g.outline) || g.holes.some((h) => pointInPolygon(p, h))) continue;
    if (room.status !== 'demolished') return id;
    gone ??= id;
  }
  return gone;
}

export const roomLabel = (m: Model, id: Id | null) => {
  const r = id ? m.rooms[id] : undefined;
  return r ? [r.number, r.name].filter((x) => x).join(' ') : '';
};

/** Obrys kusu v půdorysu a jeho střed (bez údajů, které stojí výpočet místností); null = kus neexistuje. */
export function pieceFootprint(m: Model, id: Id): { outline: readonly Vec2[]; center: Vec2 } | null {
  const c = m.cabinets?.[id];
  const it = m.items?.[id];
  const b = c ? cabinetBase(m, c) : it ? itemBase(m, it) : null;
  return b && { outline: b.outline, center: centroid(b.outline, b.at) };
}

/** Údaje všech kusů nábytku (počítá se jednou pro model). */
export const allFurnitureFacts = modelMemo(
  () => '',
  (m: Model): readonly FurnitureFacts[] => {
    const marks = furnitureMarks(m);
    // Geometrie místností jednou za podlaží (kontrola rozdílu I1c: ne pro každý kus znovu).
    const rooms = new Map<Id, ReadonlyMap<Id, RoomGeometry>>();
    const roomsOf = (sid: Id): ReadonlyMap<Id, RoomGeometry> => {
      const have = rooms.get(sid);
      if (have) return have;
      const geo = allRoomGeometry(m, sid);
      rooms.set(sid, geo);
      return geo;
    };
    return furniturePieces(m).flatMap((p) => {
      const c = p.kind === 'cabinet' ? m.cabinets?.[p.id] : undefined;
      const it = p.kind === 'item' ? m.items?.[p.id] : undefined;
      const b = c ? cabinetBase(m, c) : it ? itemBase(m, it) : null;
      if (!b) return [];
      const center = centroid(b.outline, b.at);
      const roomId = roomAt(m, roomsOf(p.storeyId), center);
      const r = (n: number) => Math.round(n);
      return [
        {
          id: p.id,
          kind: p.kind,
          mark: marks.get(p.id) ?? '',
          name: b.name,
          width: b.width,
          depth: b.depth,
          height: b.height,
          size: `${r(b.width)} × ${r(b.depth)} × ${r(b.height)}`,
          material: b.material,
          storeyId: p.storeyId,
          storey: m.storeys[p.storeyId]?.name ?? '',
          roomId,
          room: roomLabel(m, roomId),
          center,
          outline: b.outline,
          ...(b.upholstery && { upholstery: b.upholstery }),
        },
      ];
    });
  },
);

export const furnitureFactsOf = (m: Model, id: Id): FurnitureFacts | null =>
  allFurnitureFacts(m).find((f) => f.id === id) ?? null;

/** Kus nábytku, do jehož půdorysu padne bod na podlaží (nejmenší obrys vyhraje); null = žádný. */
export function furnitureAt(m: Model, storeyId: Id, p: Vec2): Id | null {
  const area = (o: readonly Vec2[]) =>
    Math.abs(
      o.reduce(
        (s, a, i) => s + a.x * (o[(i + 1) % o.length] as Vec2).y - (o[(i + 1) % o.length] as Vec2).x * a.y,
        0,
      ),
    ) / 2;
  const hits = allFurnitureFacts(m).filter(
    (f) => f.storeyId === storeyId && f.outline.length > 2 && pointInPolygon(p, f.outline),
  );
  hits.sort((a, b) => area(a.outline) - area(b.outline));
  return hits[0]?.id ?? null;
}
