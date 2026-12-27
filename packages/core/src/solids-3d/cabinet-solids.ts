// 3D tělesa skříní (návrh nábytku N1): jeden kvádr na dílec z jádra (cabinet/solids.ts; otevřená dvířka
// open.ts), tělesa seskupená
// po materiálech; hrany = obrysy dílců. Jen skříně hlavní varianty ve viditelné vrstvě Nábytek, po pravidlech
// grafiky a skrytí v pohledu.
import { cabinetFacts } from '../cabinet/draw-view.ts';
import { openCabinetSolids } from '../cabinet/open.ts';
import { decalMeshes } from '../cabinet/graphic-decals.ts';
import { cabinetTriangles } from '../cabinet/solid-mesh.ts';
import { cabinetEdges, type CabinetSolid, cabinetSolids } from '../cabinet/solids.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import { FURNITURE_FALLBACK_COLOR } from '../item/role-color.ts';
import type { Model } from '../model/types.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { subjectState } from '../view/effective.ts';
import { viewShows } from '../view/hidden.ts';
import { partSolids, shownPart, wholeOf } from '../piece-drawing/scope.ts';
import type { GraphicView } from '../view/types.ts';
import { meshPart } from './item-mesh.ts';
import { materialOpacity, type Solid } from './solids.ts';

const flat = (pts: readonly Vec3[]) => pts.flatMap((p) => [p.x, p.y, p.z]);

/**
 * Tělesa skříně; `perBoard` = každý dílec samostatné těleso s id dílce (výběr dílce ve 3D editoru skříně,
 * připomínka uživatele k náhledu A1 2026-12-15), jinak celá skříň jedním id po materiálech.
 */
export function cabinetSolids3d(model: Model, c: Cabinet, open = false, perBoard = false): Solid[] {
  // Pěna a podklad celé pod potahem ve 3D nejsou vidět (STAV-calouneni 5).
  const whole = wholeOf(c);
  const drawn = open ? openCabinetSolids(model, whole) : cabinetSolids(model, whole);
  const all = partSolids(c, drawn).filter((x) => !x.inside);
  const groups = new Map<string, CabinetSolid[]>();
  for (const x of all) {
    const k = `${perBoard ? x.boardId : ''}|${x.materialId ?? ''}`;
    groups.set(k, [...(groups.get(k) ?? []), x]);
  }
  const opacity = (x: CabinetSolid) =>
    materialOpacity(x.materialId ? model.materials[x.materialId] : undefined);
  const hiding = all.filter((x) => x.mesh && opacity(x) >= 1);
  const graphics = all.flatMap((x) => decalSolids(x, perBoard ? null : c.id, opacity(x)));
  const bodies = [...groups].flatMap(([k, list]) => {
    const materialId = list[0]?.materialId ?? '';
    const mat = materialId ? model.materials[materialId] : undefined;
    const base = {
      elementId: perBoard ? (k.split('|')[0] as string) : c.id,
      materialId: materialId || null,
      color: mat?.color ?? FURNITURE_FALLBACK_COLOR,
      opacity: materialOpacity(mat),
      slabs: [],
    };
    const flats = list.filter((x) => !x.mesh);
    // Oblý vlastní díl (trubka, rotace) je síť s hladkými normálami jako u předmětů.
    const round = meshPart(list, { hiding });
    return [
      ...(flats.length
        ? [
            {
              ...base,
              // Bez stěn mezi kusy dílce s výřezem (prosvítaly jako šikmé čáry, připomínka 2026-12-18).
              mesh: cabinetTriangles(flats).flatMap((t) => flat(t)),
              // Hrany každého dílce zvlášť (spáry mezi deskami vidět, švy kusů dílce s výřezem ne).
              edges: cabinetEdges(flats),
            },
          ]
        : []),
      ...(round ? [{ ...base, ...round }] : []),
    ];
  });
  return [...bodies, ...graphics];
}

/** Grafika na dílci (atyp A6): barevné plošky před deskou; bez `elementId` nese id výběru `fit:<id>`. */
function decalSolids(x: CabinetSolid, elementId: string | null, under: number): Solid[] {
  return (x.decals ?? []).flatMap((d) =>
    decalMeshes(d)
      .filter((k) => k.points.length)
      .map((k): Solid => ({
        elementId: elementId ?? d.id,
        materialId: null,
        color: k.color,
        // Gravura do skla je vidět i přes sklo.
        opacity: under < 1 && !k.image ? 0.9 : 1,
        slabs: [],
        mesh: flat(k.points),
        ...(!d.raised && { decal: true as const }),
        ...(k.image && k.uv && { image: { data: k.image, uv: k.uv } }),
      })),
  );
}

/** Skříně, které 3D pohled ukáže. */
export const shownCabinets = (model: Model, view: GraphicView): Cabinet[] =>
  subjectState(model.display, view, { kind: 'cabinet', category: 'furniture' }).visible
    ? Object.values(model.cabinets ?? {})
        .filter(
          (c) =>
            c.variant.kind === 'main' &&
            viewShows(model, view, c.id) &&
            resolveGraphics(model.display, view, cabinetFacts(c, model)).effect.visible,
        )
        .map((c) => shownPart(model, view, c))
    : [];
