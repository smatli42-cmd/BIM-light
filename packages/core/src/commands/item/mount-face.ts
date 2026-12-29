// Uložení kusu na ploše z příkazu (navrh-jednotny-predmet J1; STAV-nabytek-atyp / panel 2–4): hostitel, strana a poloha –
// střed u, v, vzdálenosti od hran, bod v půdorysu, nebo střed plochy. Nedostupná strana, sklo a kus mimo plochu jsou
// chyba příkazu, která říká, co zadat.
import { insideRing } from '../../covering/clip-line.ts';
import { hardFace } from '../../cabinet/upholstery-side.ts';
import { itemLabel } from '../../item/between-follow.ts';
import { shrunkParams } from '../../item/face-fields.ts';
import { centreFromEdges, faceExtent } from '../../item/face-edges.ts';
import { faceFrame, faceMountAt, facePose, faceUnder, itemCentre } from '../../item/face-frame.ts';
import { itemTemplateOf } from '../../item/frame.ts';
import {
  faceOf,
  hostKey,
  isUpright,
  type FaceHost,
  type FaceMount,
  type MountSide,
} from '../../item/mount-types.ts';
import { hostName } from '../../item/mount-follow.ts';
import { hangsUnder } from '../../item/place-default.ts';
import { outerSide, uprightSides } from '../../item/side-face.ts';
import type { Item, ItemParams } from '../../item/types.ts';
import { nearFace } from '../../item/wall-face.ts';
import type { Model } from '../../model/types.ts';
import { findWall } from '../../wall/queries.ts';
import { fail } from '../types.ts';
import type { FaceEdges, FaceHostParam, FaceParam } from './mount-schema.ts';
import { putItem } from './shared.ts';

const SIDE_NAMES: Readonly<Record<MountSide, string>> = {
  top: 'horní líc',
  bottom: 'spodní líc',
  left: 'levá strana',
  right: 'pravá strana',
  front: 'přední strana',
  back: 'zadní strana',
};

const boardOf = (m: Model, h: { readonly board: readonly [string, string] }) =>
  m.cabinets?.[h.board[0]]?.boards.find((b) => b.id === h.board[1]);

/** Proč hostitel tuhle stranu nemá. */
function hostError(m: Model, host: FaceHost, side: MountSide): string {
  const b = 'board' in host ? boardOf(m, host) : undefined;
  if (b) {
    const sides = b.orientation === 'flat' ? ['top', 'bottom'] : uprightSides(b);
    return `mount.side: dílec „${b.name}“ stranu ${side} nemá – zadej ${sides.join(' nebo ')}`;
  }
  if ('behind' in host) return `mount.host.behind: kus nábytku ${host.behind} neexistuje`;
  const what = isUpright(side) ? 'svislý dílec skříně ani stěna' : 'pracovní deska ani vodorovný dílec';
  return `mount.host: ${hostName(m, host)} není ${what}`;
}

const outside = (m: Model, it: Item, side: MountSide) =>
  itemTemplateOf(m, it)?.panel
    ? `Panel na ploše skoro neleží (${SIDE_NAMES[side]} hostitele) – posuň ho, ať na ní drží aspoň desetina panelu`
    : `Střed předmětu leží mimo plochu (${SIDE_NAMES[side]} hostitele)`;

/** Uložení na ploše pro kus v jeho dnešní poloze; plocha neexistuje nebo kus leží mimo = chyba. */
export function faceMountFor(m: Model, it: Item, host: FaceHost, side: MountSide, angle?: number): FaceMount {
  if (!faceFrame(m, host, side)) fail('invalid-params', hostError(m, host, side));
  const mount = faceMountAt(m, it, host, side, angle);
  return mount ? fitted(m, it, mount) : fail('invalid', outside(m, it, side));
}

/** Uložení, jehož poloha jde dopočítat; výřez přes hranu plochy = chyba (Rozhodl Code J3 2). */
function fitted(m: Model, it: Item, mount: FaceMount): FaceMount {
  if (facePose(m, it, mount)) return mount;
  const f = faceFrame(m, mount.host, mount.side, mount.u);
  if (!itemTemplateOf(m, it)?.panel && f?.rings.some((r) => insideRing({ x: mount.u, y: mount.v }, r)))
    fail('invalid', 'Výřez předmětu by vyšel mimo plochu – posuň ho dál od hrany');
  return fail('invalid', outside(m, it, mount.side));
}

/** Líc stěny: zadaný, jinak ten blíž bodu kusu. */
function hostOf(m: Model, it: Item, h: FaceHostParam, here: boolean): FaceHost {
  if (!('wall' in h)) return h;
  const w = findWall(m, h.wall) ?? fail('not-found', `Stěna ${h.wall} neexistuje`);
  if (h.face) return { wall: h.wall, face: h.face };
  if (!here) fail('invalid-params', 'mount.host.face: zadej líc stěny ref nebo opp, nebo bod point u ní');
  return { wall: h.wall, face: nearFace(m, w, it.point).face };
}

/** Strana hostitele: zadaná, jinak horní (kus pod deskou spodní), svislý dílec vnější, stěna její líc. */
function sideOf(m: Model, it: Item, p: FaceParam, host: FaceHost | undefined): MountSide {
  if (host && ('wall' in host || 'behind' in host)) return 'front';
  const b = host && 'board' in host ? boardOf(m, host) : undefined;
  const c = host && 'board' in host ? m.cabinets?.[host.board[0]] : undefined;
  const outer = b && c ? outerSide(c, b) : null;
  if (p.side && p.side !== 'side') return p.side;
  if (p.side === 'side' && !host)
    fail(
      'invalid-params',
      'mount.host: svislý líc potřebuje dílec { board: [skříň, dílec] } nebo stěnu { wall }',
    );
  if (outer) return outer;
  if (p.side === 'side') fail('invalid-params', hostError(m, host as FaceHost, 'front'));
  return hangsUnder(m, it) ? 'bottom' : 'top';
}

/** Čalounění na sklo ani zrcadlo nejde. */
function checkGlass(m: Model, it: Item, host: FaceHost): void {
  const b = 'board' in host ? boardOf(m, host) : undefined;
  if (b && hardFace(b) && itemTemplateOf(m, it)?.panel)
    fail('invalid', `Dílec ${b.name} je sklo nebo zrcadlo – panel na něm nedrží, vyber jiný dílec`);
}

/** Výška spodku panelu na stěně bez zadané výšky (mm): opěrák nad lavicí. */
const WALL_BOTTOM = 500;

function fromEdges(m: Model, it: Item, base: FaceMount, e: FaceEdges): FaceMount {
  if (e.left !== undefined && e.right !== undefined)
    fail('invalid-params', 'mount.edges: zadej left, nebo right – šířku panelu mění params');
  if (e.bottom !== undefined && e.top !== undefined)
    fail('invalid-params', 'mount.edges: zadej bottom, nebo top – výšku panelu mění params');
  const x = faceExtent(m, it, base) ?? fail('invalid-params', hostError(m, base.host, base.side));
  return { ...base, ...centreFromEdges(x, e) };
}

/** Kde kus na ploše je: u, v; od hran; bod v půdorysu (`here`); jinak střed plochy. */
function spotOf(m: Model, it: Item, p: FaceParam, base: FaceMount, o: FaceOpts): FaceMount {
  const { u, v } = p;
  if (u !== undefined || v !== undefined) {
    if (u === undefined || v === undefined) return fail('invalid-params', 'mount.u, v: zadej obě souřadnice');
    return { ...base, u, v };
  }
  if (p.edges) return fromEdges(m, it, base, p.edges);
  if (!o.here) {
    const low =
      !('board' in base.host) && isUpright(base.side)
        ? { bottom: o.height ? it.elevation : WALL_BOTTOM }
        : {};
    return fromEdges(m, it, base, o.height && isUpright(base.side) ? bottomAt(m, it, base) : low);
  }
  const at = faceMountFor(m, it, base.host, base.side, base.angle);
  // Bod v půdorysu výšku na svislé ploše neříká: bez zadané výšky střed dílce, na stěně nad lavicí.
  if (!isUpright(base.side) || o.height) return at;
  const mid = fromEdges(m, it, base, 'board' in base.host ? {} : { bottom: WALL_BOTTOM });
  return { ...at, v: mid.v };
}

/** Zadaná výška spodku kusu nad podlahou jako vzdálenost od spodní hrany plochy. */
function bottomAt(m: Model, it: Item, base: FaceMount): FaceEdges {
  const f = faceFrame(m, base.host, base.side);
  if (!f) return {};
  return { bottom: it.elevation + (m.storeys[f.storeyId]?.elevation ?? 0) - f.z0 };
}

/** Hláška o polích, která se na menší desku nevešla. */
const fewer = (m: Model, it: Item, p: ItemParams) =>
  `${itemLabel(m, it)}: na menší ploše zůstalo ${String(p['cols'])} × ${String(p['rows'])} polí, víc se jich nevejde.`;

export interface FaceOpts {
  readonly notes?: string[];
  /** Bod kusu zadal příkaz – platí jako poloha na ploše. */
  readonly here: boolean;
  /** Výšku spodku zadal příkaz. */
  readonly height: boolean;
  /** Kus už v modelu stojí: na vodorovné ploše zůstane pod svým místem (panel jde na její střed). */
  readonly stands: boolean;
}

/** Dosavadní uložení na téže ploše doplní, co příkaz nezadal (hostitel, strana, natočení). */
function completed(it: Item, p: FaceParam): FaceParam {
  const old = faceOf(it);
  const partial = p.angle !== undefined || p.edges || p.u !== undefined || p.v !== undefined;
  if (!old || p.host || !partial) return p;
  const spot = p.edges || p.u !== undefined || p.v !== undefined ? {} : { u: old.u, v: old.v };
  return { ...{ host: old.host, side: old.side, angle: old.angle }, ...spot, ...p };
}

/** Kus na ploše: zadaný hostitel, nebo plocha pod středem kusu. */
export function onFace(m: Model, item: Item, param: FaceParam, o: FaceOpts): Model {
  const p = completed(item, param);
  const { mount: _old, laid: _laid, ...bare } = item;
  let it: Item = bare;
  const given = p.host && hostOf(m, it, p.host, o.here || o.stands);
  const side = sideOf(m, it, p, given);
  // Kus pod deskou visí pod plochou, na které by stál (Rozhodl Code J3 1).
  const look = hangsUnder(m, it) && side === 'bottom' ? 'top' : side;
  if (!given && (p.u !== undefined || p.v !== undefined))
    fail('invalid-params', 'mount.u, v: střed v ploše potřebuje host');
  if (!given && isUpright(side))
    fail(
      'invalid-params',
      'mount.host: svislý líc potřebuje dílec { board: [skříň, dílec] } nebo stěnu { wall }',
    );
  const host =
    given ??
    faceUnder(m, it.storeyId, itemCentre(m, it), look) ??
    fail('invalid', `Pod předmětem není žádná plocha (${SIDE_NAMES[look]} pracovní desky nebo dílce)`);
  if (!faceFrame(m, host, side)) fail('invalid-params', hostError(m, host, side));
  checkGlass(m, it, host);
  const base: FaceMount = { kind: 'face', host, side, u: 0, v: 0, angle: p.angle ?? 0 };
  const from = faceOf(item);
  if (from && (hostKey(from.host) !== hostKey(host) || from.side !== side)) {
    const params = shrunkParams(m, it, base);
    if (params !== it.params) o.notes?.push(fewer(m, item, params));
    it = { ...it, params };
  }
  // Vodorovná plocha bez polohy: rozhoduje bod kusu a jeho natočení.
  const stays = o.here || !given || (o.stands && !itemTemplateOf(m, it)?.panel);
  const plain = !isUpright(side) && stays && p.u === undefined && p.v === undefined && !p.edges;
  const mount = plain ? faceMountFor(m, it, host, side) : fitted(m, it, spotOf(m, it, p, base, o));
  return putItem(m, { ...it, ...facePose(m, it, mount), mount });
}
