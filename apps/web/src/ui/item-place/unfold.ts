// Kdy velká kresba ukáže rozvinutou desku čelem nebo řadu skříní místo pohledu na skříň (maketa menu nábytku, „Panel na
// boku“ a „Sedák mezi skříněmi“): zvolená nebo vybraná plocha, kterou pohled vidí jen z hrany nebo vůbec, a věci
// mezi skříněmi.
import {
  editorSpot,
  faceHostIds,
  faceFrame,
  hostKey,
  inView,
  isFront,
  itemKindOf,
  pickedItem,
  spotPoint,
  type Cabinet,
  type Face,
  type FaceMount,
  type Model,
  type SpotView,
} from '@bim-light/core';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { cutCabinet } from '../../session/cabinet-cut.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';

export type Unfold =
  | { readonly kind: 'row'; readonly key: string }
  | { readonly kind: 'face'; readonly face: Face; readonly key: string };

/** Vidí pohled střed kusu na jeho ploše zepředu? */
function seen(m: Model, c: Cabinet, view: SpotView, mount: FaceMount, bare: boolean): boolean {
  const f = faceFrame(m, mount.host, mount.side, mount.u);
  if (!f) return false;
  const p = inView(m, c, view, spotPoint(f, mount.side, mount.u, mount.v)).at;
  const spot = editorSpot(m, cutCabinet(c), view, p, 0, bare ? { skip: isFront } : {});
  return spot?.seen === 'both' && spot.side === mount.side && hostKey(spot.host) === hostKey(mount.host);
}

export function unfoldOf(m: Model, c: Cabinet, view: SpotView | '3d', bare: boolean): Unfold | null {
  const t = placeToolOf(c.id);
  if (t) {
    if (t.pose) return { kind: 'row', key: 'nastroj' };
    return t.face && faceFrame(m, t.face.host, t.face.side)
      ? { kind: 'face', face: t.face, key: `nastroj:${hostKey(t.face.host)}:${t.face.side}` }
      : null;
  }
  const pick = pickedBoardsOf(c.id)[0];
  const it = pickedItem(m, pick);
  if (!pick || !it) return null;
  if (itemKindOf(pick) === 'mezi') return { kind: 'row', key: pick };
  const mount = it.mount;
  if (mount?.kind !== 'face') return null;
  const own = faceHostIds(mount.host).cabinet === c.id;
  if (own && (view === '3d' || seen(m, c, view, mount, bare))) return null;
  return { kind: 'face', face: mount, key: pick };
}
