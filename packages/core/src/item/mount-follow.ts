// Uložení kusů po příkazu (navrh-jednotny-predmet, etapa J1; obecné místo followAppliances): kus v přihrádce
// jde s přihrádkou (S2), kus na ploše s pracovní deskou nebo dílcem. Posune-li příkaz kus sám (tah, kopie),
// uložení se přepočte z nové polohy; posun mimo plochu nebo zaniklý / zmenšený hostitel = kus zůstane volně
// stát a příkaz vrátí upozornění (Rozhodl Code 5, nikdy potichu).
import { followLeft, followSlots } from '../appliance/host.ts';
import { followOffset, hostAt } from '../electro/follow.ts';
import { keptCorner, newWall, onWallFace, riseOf, turnedAway } from '../fixture/follow.ts';
import { isWallFixture } from '../fixture/kind.ts';
import { cornerAfterMove } from '../fixture/follow.ts';
import { dot, pathLength, sub } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { findWall } from '../wall/queries.ts';
import { omitIds } from '../model/update.ts';
import { followBetween, isNewHost, itemLabel } from './between-follow.ts';
import { goneWithHost } from './furniture-part.ts';
import { shrunkParams } from './face-fields.ts';
import { faceFrame, faceMountAt, facePose, faceUnder, itemCentre } from './face-frame.ts';
import { freeItem, itemTemplateOf } from './frame.ts';
import { mapMount } from './host-id.ts';
import { faceHostIds, faceOf, hostKey, isUpright, type FaceHost, type FaceMount } from './mount-types.ts';
import { hangsUnder } from './place-default.ts';
import { sideFrame } from './side-face.ts';
import type { Item } from './types.ts';
import { nearFace, wallUnder } from './wall-face.ts';

const close = (a: number, b: number) => Math.abs(a - b) < 0.01;

/** Název hostitele do hlášky („pracovní deska PD1“, „dílec strop skříně A01“). */
export function hostName(m: Model, h: FaceHost): string {
  if ('worktop' in h) return `pracovní deska ${m.worktops?.[h.worktop]?.mark ?? ''}`.trim();
  if ('wall' in h) return 'stěna';
  if ('behind' in h) return `stěna za kusem ${m.cabinets?.[h.behind]?.mark ?? ''}`.trim();
  const c = m.cabinets?.[h.board[0]];
  const b = c?.boards.find((x) => x.id === h.board[1]);
  return `${b ? `dílec ${b.name}` : 'dílec'} skříně ${c?.mark ?? ''}`.trim();
}

/**
 * Posunul příkaz kus sám? (jiný bod nebo natočení než před příkazem při stejném uložení; nový kus ano, jen ne na nové
 * skříni – kopie nebo vložení z knihovny převzaly uložení i se skříní)
 */
function movedItself(before: Model, it: Item, mount: FaceMount): boolean {
  const b = before.items?.[it.id];
  if (!b) return !isNewHost(before, faceHostIds(mount.host).cabinet);
  if (JSON.stringify(faceOf(b)) !== JSON.stringify(mount)) return false;
  return !close(b.point.x, it.point.x) || !close(b.point.y, it.point.y) || !close(b.rotation, it.rotation);
}

const samePose = (it: Item, p: NonNullable<ReturnType<typeof facePose>>) =>
  p.storeyId === it.storeyId &&
  close(p.point.x, it.point.x) &&
  close(p.point.y, it.point.y) &&
  close(p.rotation, it.rotation) &&
  close(p.elevation, it.elevation);

/**
 * Skříňka, ke které je kus na desce vázaný, z desky vypadla (smazaná) = jiná soustava (u, v): uložení se
 * přepočte z dnešní polohy, kus zůstane na místě. Bez `cabinet` (starší zápis) rozhoduje první skříňka.
 */
function newBase(before: Model, m: Model, h: FaceHost): boolean {
  if (!('worktop' in h)) return false;
  const now = m.worktops?.[h.worktop]?.cabinetIds;
  if (h.cabinet) return !!now && !now.includes(h.cabinet);
  const was = before.worktops?.[h.worktop]?.cabinetIds[0];
  return was !== undefined && was !== now?.[0];
}

/** Hostitel, kus ani podlaží se příkazem nezměnily (porovnání odkazem) – nic se nepočítá. */
function untouched(before: Model, m: Model, it: Item, h: FaceHost): boolean {
  if (before.items?.[it.id] !== it || before.storeys !== m.storeys || before.itemTypes !== m.itemTypes)
    return false;
  // Změna vlastní šablony (PS2) mění tvar kusů – plocha je musí znovu usadit.
  if (before.itemTemplates !== m.itemTemplates) return false;
  if ('board' in h) return before.cabinets?.[h.board[0]] === m.cabinets?.[h.board[0]];
  const walls = before.elements === m.elements && before.wallTypes === m.wallTypes;
  if ('wall' in h) return walls;
  if ('behind' in h) return walls && before.cabinets?.[h.behind] === m.cabinets?.[h.behind];
  const w = m.worktops?.[h.worktop];
  return (
    !!w &&
    before.worktops?.[h.worktop] === w &&
    w.cabinetIds.every((c) => before.cabinets?.[c] === m.cabinets?.[c])
  );
}

/**
 * Kus posunutý mimo svou plochu nad jinou plochou se k ní převáže (Rozhodl Code J2 3, jako gravitace
 * v Archicadu); jinak null. Zaniklý hostitel kus nepřeváže – zůstane volně (RC5).
 */
function rehosted(m: Model, it: Item, side: FaceMount['side'], turned: boolean): FaceMount | null {
  if (isUpright(side)) {
    if (isWallFixture(m, it)) return newWall(m, it, turned);
    const w = itemTemplateOf(m, it)?.panel ? wallUnder(m, it.storeyId, it.point, REACH) : null;
    return w && faceMountAt(m, it, w, 'front');
  }
  const look = side === 'bottom' && hangsUnder(m, it) ? 'top' : side;
  const h = faceUnder(m, it.storeyId, itemCentre(m, it), look);
  return h && faceMountAt(m, it, h, side);
}

/** Jak daleko od svislé plochy smí být posunutý kus, aby na ní zůstal (mm; jako elektro prvek u stěny). */
const REACH = 300;

/** Kus posunutý dál od své svislé plochy na ni už nepatří. */
function away(m: Model, it: Item, mount: FaceMount): boolean {
  const f = isUpright(mount.side) ? sideFrame(m, mount.host, mount.side, mount.u) : null;
  return !!f && Math.abs(dot(sub(it.point, f.origin), f.ey)) > REACH;
}

/**
 * Panel na stěně po změně stěn (základ 4, stejně jako elektro prvek): jde po referenční čáře se stěnou, po
 * rozdělení nebo zániku přejde na stěnu, která pod ním stojí. null = stěna zmizela a jiná tu není.
 */
function onWall(before: Model, m: Model, it: Item, mount: FaceMount): FaceMount | null {
  if (!('wall' in mount.host)) return mount;
  const [was, now] = [findWall(before, mount.host.wall), findWall(m, mount.host.wall)];
  if (!was) return now ? mount : null;
  const u = now ? (now.path === was.path ? mount.u : followOffset(mount.u, was.path, now.path)) : null;
  const b = before.items?.[it.id];
  const rise = b && JSON.stringify(faceOf(b)) === JSON.stringify(mount) ? riseOf(before, m, b, it) : 0;
  const long = u !== null && isWallFixture(m, it) && onWallFace(m, mount.host, u);
  if (now && u !== null && (long || (u >= -1 && u <= pathLength(now.path) + 1)))
    return u === mount.u && !rise ? mount : { ...mount, u, v: mount.v + rise };
  // Smazaná nebo zkrácená předstěna: předmět se vrátí na stěnu za ní.
  const back = was.front && findWall(m, was.front.wallId) ? was.front : null;
  if (back) return faceMountAt(m, it, { wall: back.wallId, face: back.face }, 'front');
  const w = hostAt(before, m, it, it.point, now?.id);
  return w ? faceMountAt(m, it, { wall: w.id, face: nearFace(m, w, it.point).face }, 'front') : null;
}

/** Hostitelská stěna se příkazem nepohnula. */
const sameWall = (before: Model, m: Model, { host }: FaceMount): boolean =>
  'wall' in host && findWall(before, host.wall)?.path === findWall(m, host.wall)?.path;

/** Kus na ploše po příkazu: nová poloha z hostitele, nebo nové uložení z polohy; null = kus se uvolní. */
function followFace(before: Model, m: Model, it: Item, mount: FaceMount): Item | null {
  if (untouched(before, m, it, mount.host)) return it;
  const moved = movedItself(before, it, mount);
  const again = moved || newBase(before, m, mount.host);
  const at = again ? faceMountAt(m, it, mount.host, mount.side) : onWall(before, m, it, mount);
  const turned = moved && sameWall(before, m, mount) && turnedAway(before.items?.[it.id], m, it, mount);
  const here = again && at && (turned || away(m, it, at)) ? null : at;
  const next = here ? keptCorner(before, m, it, here) : moved ? rehosted(m, it, mount.side, turned) : null;
  const params = next && hostKey(next.host) !== hostKey(mount.host) ? shrunkParams(m, it, next) : it.params;
  const own = params === it.params ? it : { ...it, params };
  const pose = next && facePose(m, own, next);
  if (!next || !pose) return null;
  const changed = JSON.stringify(next) !== JSON.stringify(mount);
  const put = !changed && samePose(it, pose) ? it : { ...own, ...pose, mount: next };
  const shifted = hostKey(next.host) !== hostKey(mount.host) || Math.abs(next.u - mount.u) > 1;
  return cornerAfterMove(before, m, put, next, shifted);
}

function freeNote(before: Model, m: Model, it: Item, mount: FaceMount): string {
  const what = itemLabel(m, it);
  if (faceFrame(m, mount.host, mount.side, mount.u))
    return `${what} zůstal volně na místě – už neleží na ploše (${hostName(m, mount.host)}).`;
  const gone = 'board' in mount.host ? 'zanikl' : 'byla smazána';
  return `${what} zůstal volně na místě – ${hostName(before, mount.host)} ${gone}.`;
}

/** Kusy na ploše po příkazu. */
export function followFaces(before: Model, m: Model, notes?: string[]): Model {
  let items = m.items;
  for (const it of Object.values(m.items ?? {})) {
    const mount = faceOf(it);
    if (!mount) continue;
    const next = followFace(before, m, it, mount);
    if (next === it) continue;
    if (next) {
      items = { ...items, [it.id]: next };
      continue;
    }
    items = { ...items, [it.id]: freeItem(m, it) };
    notes?.push(freeNote(before, m, it, mount));
  }
  return items === m.items ? m : { ...m, items };
}

/** Panely a kování smazaných kusů nábytku zmizí s nimi. */
function withoutLost(before: Model, m: Model, notes?: string[]): Model {
  if (before.cabinets === m.cabinets && before.worktops === m.worktops) return m;
  const gone = Object.values(m.items ?? {}).filter((it) => goneWithHost(before, m, it));
  for (const it of gone) notes?.push(`${itemLabel(m, it)} byl smazán i s kusem nábytku, na kterém držel.`);
  return gone.length
    ? {
        ...m,
        items: omitIds(
          m.items,
          gone.map((it) => it.id),
        ),
      }
    : m;
}

/** Všechna uložení po příkazu: díly smazaných kusů, přihrádky, plochy, pak panely mezi skříněmi. */
export function followMounts(before: Model, after: Model, notes?: string[]): Model {
  const m = withoutLost(before, after, notes);
  return followBetween(
    before,
    followFaces(before, followLeft(before, followSlots(before, m, notes)), notes),
    notes,
  );
}

/** Předměty uložené na kusech, které přenos mezi instancemi skupiny nahradil novými (RD-17). */
export function relinkMounts(m: Model, map: ReadonlyMap<Id, Id>): Model {
  const next = Object.values(m.items ?? {}).flatMap((it) => {
    if (!it.mount) return [];
    // I věc na pracovní desce se drží své skříňky: desku přenos nemění, skříňku pod ní ano.
    let hit = false;
    const mount = mapMount(it.mount, (id) => {
      hit ||= map.has(id);
      return map.get(id) ?? id;
    });
    return hit ? [[it.id, { ...it, mount }] as const] : [];
  });
  return next.length ? { ...m, items: { ...m.items, ...Object.fromEntries(next) } } : m;
}
