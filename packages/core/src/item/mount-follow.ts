// Uložení kusů po příkazu (navrh-jednotny-predmet, etapa J1; obecné místo followAppliances): kus v přihrádce
// jde s přihrádkou (S2), kus na ploše s pracovní deskou nebo dílcem. Posune-li příkaz kus sám (tah, kopie),
// uložení se přepočte z nové polohy; posun mimo plochu nebo zaniklý / zmenšený hostitel = kus zůstane volně
// stát a příkaz vrátí upozornění (Rozhodl Code 5, nikdy potichu).
import { followSlots } from '../appliance/host.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { faceFrame, faceMountAt, facePose, faceUnder, itemCentre } from './face-frame.ts';
import { faceOf, type FaceHost, type FaceMount, type ItemMount } from './mount-types.ts';
import { hangsUnder } from './place-default.ts';
import type { Item } from './types.ts';

const close = (a: number, b: number) => Math.abs(a - b) < 0.01;

/** Název hostitele do hlášky („pracovní deska PD1“, „dílec strop skříně A01“). */
export function hostName(m: Model, h: FaceHost): string {
  if ('worktop' in h) return `pracovní deska ${m.worktops?.[h.worktop]?.mark ?? ''}`.trim();
  const c = m.cabinets?.[h.board[0]];
  const b = c?.boards.find((x) => x.id === h.board[1]);
  return `${b ? `dílec ${b.name}` : 'dílec'} skříně ${c?.mark ?? ''}`.trim();
}

/** Posunul příkaz kus sám? (jiný bod nebo natočení než před příkazem při stejném uložení; nový kus ano) */
function movedItself(before: Model, it: Item, mount: FaceMount): boolean {
  const b = before.items?.[it.id];
  if (!b) return true;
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
  if (!('worktop' in h)) return before.cabinets?.[h.board[0]] === m.cabinets?.[h.board[0]];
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
function rehosted(m: Model, it: Item, side: FaceMount['side']): FaceMount | null {
  const look = side === 'bottom' && hangsUnder(m, it) ? 'top' : side;
  const h = faceUnder(m, it.storeyId, itemCentre(m, it), look);
  return h && faceMountAt(m, it, h, side);
}

/** Kus na ploše po příkazu: nová poloha z hostitele, nebo nové uložení z polohy; null = kus se uvolní. */
function followFace(before: Model, m: Model, it: Item, mount: FaceMount): Item | null {
  if (untouched(before, m, it, mount.host)) return it;
  const moved = movedItself(before, it, mount);
  const again = moved || newBase(before, m, mount.host);
  const here = again ? faceMountAt(m, it, mount.host, mount.side) : mount;
  const next = here ?? (moved ? rehosted(m, it, mount.side) : null);
  const pose = next && facePose(m, it, next);
  if (!next || !pose) return null;
  const changed = JSON.stringify(next) !== JSON.stringify(mount);
  if (!changed && samePose(it, pose)) return it;
  return { ...it, ...pose, mount: next };
}

function freeNote(before: Model, m: Model, it: Item, mount: FaceMount): string {
  const what = `Předmět ${it.mark ?? m.itemTypes?.[it.typeId]?.mark ?? ''}`.trimEnd();
  if (faceFrame(m, mount.host, mount.side))
    return `${what} zůstal volně na místě – už neleží na ploše (${hostName(m, mount.host)}).`;
  const gone = 'worktop' in mount.host ? 'byla smazána' : 'zanikl';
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
    const { mount: _m, ...free } = it;
    items = { ...items, [it.id]: free };
    notes?.push(freeNote(before, m, it, mount));
  }
  return items === m.items ? m : { ...m, items };
}

/** Všechna uložení po příkazu: přihrádky, pak plochy. */
export function followMounts(before: Model, m: Model, notes?: string[]): Model {
  return followFaces(before, followSlots(before, m, notes), notes);
}

/** Uložení na hostiteli podle `map` (starý kus → jeho nástupce); bez nástupce zůstává. */
function mappedMount(mount: ItemMount, map: ReadonlyMap<Id, Id>): ItemMount {
  const to = (id: Id) => map.get(id) ?? id;
  if (mount.kind === 'slot') return { ...mount, cabinetId: to(mount.cabinetId) };
  const h = mount.host;
  if ('board' in h) return { ...mount, host: { board: [to(h.board[0]), h.board[1]] } };
  return { ...mount, host: { worktop: to(h.worktop), ...(h.cabinet && { cabinet: to(h.cabinet) }) } };
}

/** Předměty uložené na kusech, které přenos mezi instancemi skupiny nahradil novými (RD-17). */
export function relinkMounts(m: Model, map: ReadonlyMap<Id, Id>): Model {
  const held = (x: ItemMount) =>
    x.kind === 'slot' ? [x.cabinetId] : 'board' in x.host ? [x.host.board[0]] : [x.host.worktop];
  const next = Object.values(m.items ?? {}).flatMap((it) =>
    it.mount && held(it.mount).some((id) => map.has(id))
      ? [[it.id, { ...it, mount: mappedMount(it.mount, map) }] as const]
      : [],
  );
  return next.length ? { ...m, items: { ...m.items, ...Object.fromEntries(next) } } : m;
}
