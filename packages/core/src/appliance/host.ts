// Spotřebič v přihrádce skříně (STAV-nabytek-spotrebice S2): poloha kusu se počítá z přihrádky – střed šířky,
// spodek na desce přihrádky, líc těla v líci korpusu, natočení podle skříně (základ 4: geometrie k hostiteli).
// Nika = světlost přihrádky (šířka, výška) a hloubka od líce korpusu k zádům; kontrola proti nice typu je
// hláška, ne chyba (Rozhodl Code 5). Smazaná skříň nebo zaniklá přihrádka: spotřebič zůstane volně stát
// a příkaz vrátí upozornění (nikdy potichu).
import { typeTemplate } from '../item/template-for.ts';
import { bayFace } from '../cabinet/bay.ts';
import { cabinetFrame, toPlan } from '../cabinet/frame.ts';
import { roleThickness } from '../cabinet/roles.ts';
import { laidSpaces, rebuildCabinet } from '../cabinet/spaces.ts';
import type { Cabinet, SpaceNode } from '../cabinet/types.ts';
import { itemShape } from '../item/frame.ts';
import { slotOf, type SlotMount } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import type { GridRect } from '../panel-grid/types.ts';
import type { ApplianceHost, ApplianceNiche } from './types.ts';

/** Přihrádka hostitele: obdélník v rovině čela, líc korpusu a světlá hloubka. */
export interface HostSlot {
  readonly cabinet: Cabinet;
  readonly rect: GridRect;
  /** Líc korpusu od čela skříně (lokální y). */
  readonly y0: number;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
}

const samePath = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

export const spaceLabel = (path: readonly number[]) => path.map((i) => i + 1).join('.') || '1';

/**
 * Přihrádka hostitele podle stálého id (SP-1: dělení a šablony přečíslují cesty); bez id podle cesty.
 * Po dělení přihrádky nesou id oba díly – platí první. null = skříň nebo přihrádka zanikla.
 */
function hostSpace(c: Cabinet, host: ApplianceHost) {
  const spaces = laidSpaces(c).spaces;
  return host.space === undefined
    ? spaces.find((s) => samePath(s.path, host.path))
    : spaces.find((s) => s.panel.id === host.space);
}

/** Aktuální cesta k přihrádce hostitele; null = zanikla. */
export function hostPath(m: Model, host: ApplianceHost): readonly number[] | null {
  const c = m.cabinets?.[host.cabinetId];
  return c ? (hostSpace(c, host)?.path ?? null) : null;
}

/** Přihrádka hostitele; null = skříň nebo přihrádka neexistuje. */
export function hostSlot(m: Model, host: ApplianceHost): HostSlot | null {
  const c = m.cabinets?.[host.cabinetId];
  if (!c?.corpus) return null;
  const x = hostSpace(c, host);
  if (!x) return null;
  const side = c.boards.find((b) => b.gen === 'side-l');
  const bay = !!c.corpus.bay;
  const y0 = bay ? bayFace(c) : side ? side.y : 0;
  const back = bay || (c.removed ?? []).includes('back') ? 0 : roleThickness(c.roles, 'back');
  const r = x.rect;
  return {
    cabinet: c,
    rect: r,
    y0,
    width: r.x1 - r.x0,
    height: r.z1 - r.z0,
    depth: c.corpus.depth - y0 - back,
  };
}

/** Hloubka těla spotřebiče, které jde do niky (bez čela a madla). */
export function bodyDepth(m: Model, it: Item): number {
  const s = itemShape(m, it);
  if (!s) return 0;
  const body = s.boxes.filter((b) => b.role === 'casing');
  return body.length ? Math.max(...body.map((b) => b.y + b.dy)) : s.depth;
}

/** Výška nožek spotřebiče v místě linky: vršek je vůli pod pracovní deskou (navrh-linka-spotrebice 4); jinde 0. */
function bayFeet(m: Model, it: Item, { cabinet: c, height }: HostSlot): number {
  const bay = c.corpus?.bay;
  return bay ? Math.max(0, height - bay.clearance - (itemShape(m, it)?.height ?? 0)) : 0;
}

/** Poloha kusu v přihrádce: bod (střed zadní hrany), natočení, výška spodku a podlaží. */
export function hostedPose(m: Model, it: Item, host: ApplianceHost) {
  const slot = hostSlot(m, host);
  if (!slot) return null;
  const c = slot.cabinet;
  const f = cabinetFrame(m, c);
  const x = (slot.rect.x0 + slot.rect.x1) / 2;
  const p = toPlan(f, x, slot.y0 + bodyDepth(m, it));
  return {
    storeyId: c.storeyId,
    point: { x: p.x, y: p.y },
    rotation: c.angle,
    mirrored: false,
    elevation: c.elevation + slot.rect.z0 + bayFeet(m, it, slot),
  };
}

const mm = (v: number) => Math.round(v).toLocaleString('cs-CZ');
const range = (lo: number, hi: number) => (lo === hi ? mm(lo) : `${mm(lo)}–${mm(hi)}`);

/** Hláška niky kusu v přihrádce; null = nika sedí, nebo kus v přihrádce není. */
export function nicheProblem(m: Model, it: Item): string | null {
  const t = m.itemTypes?.[it.typeId];
  const n = t?.appliance?.niche;
  const host = slotOf(it);
  if (!host || !t || !n) return null;
  const slot = hostSlot(m, host);
  if (!slot) return null;
  const miss = nicheMiss(n, slot);
  const what = typeTemplate(m, t).name.toLowerCase();
  const where = slot.cabinet.corpus?.bay
    ? 'Místo v lince'
    : `Přihrádka ${spaceLabel(hostPath(m, host) ?? host.path)}`;
  return miss && `${where}: ${what} ${miss}`;
}

/** Co niše přihrádky chybí („potřebuje niku š … mm, má … mm“); null = spotřebič se vejde. */
export function nicheMiss(n: ApplianceNiche, slot: HostSlot): string | null {
  const out = (v: number, r: { min: number; max: number }) => v < r.min - 0.5 || v > r.max + 0.5;
  if (out(slot.width, n.width))
    return `potřebuje niku š ${range(n.width.min, n.width.max)} mm, má ${mm(slot.width)} mm`;
  if (out(slot.height, n.height))
    return `potřebuje niku v ${range(n.height.min, n.height.max)} mm, má ${mm(slot.height)} mm`;
  if (slot.depth < n.depth - 0.5)
    return `potřebuje niku hloubky aspoň ${mm(n.depth)} mm, má ${mm(slot.depth)} mm`;
  return null;
}

const close = (a: number, b: number) => Math.abs(a - b) < 0.01;

/** Skříň, kus ani to, na čem poloha záleží, se příkazem nezměnily (porovnání odkazem) – nic se nepočítá (SP-2). */
const untouched = (before: Model, m: Model, it: Item, cabinetId: string) =>
  before.items?.[it.id] === it &&
  before.cabinets?.[cabinetId] !== undefined &&
  before.cabinets[cabinetId] === m.cabinets?.[cabinetId] &&
  before.storeys === m.storeys &&
  before.itemTypes === m.itemTypes &&
  before.itemTemplates === m.itemTemplates;

/** Spotřebiče v přihrádce po příkazu: jdou s ní, bez hostitele zůstanou volně (s upozorněním). */
export function followSlots(before: Model, m: Model, notes?: string[]): Model {
  const hosted = Object.values(m.items ?? {}).filter((it) => slotOf(it));
  if (!hosted.length) return m;
  let items = m.items;
  for (const it of hosted) {
    const host = slotOf(it) as SlotMount;
    if (untouched(before, m, it, host.cabinetId)) continue;
    const path = hostPath(m, host);
    const pose = path && hostedPose(m, it, host);
    const mark = m.itemTypes?.[it.typeId]?.mark ?? '';
    if (!pose) {
      const { mount: _h, ...free } = it;
      items = { ...items, [it.id]: free };
      const gone = !m.cabinets?.[host.cabinetId];
      const cab = (before.cabinets?.[host.cabinetId] ?? m.cabinets?.[host.cabinetId])?.mark ?? '';
      notes?.push(
        gone
          ? `Spotřebič ${mark} zůstal volně na místě – skříň ${cab} byla smazána.`
          : `Spotřebič ${mark} zůstal volně na místě – přihrádka ${spaceLabel(host.path)} skříně ${cab} zanikla.`,
      );
      continue;
    }
    const moved = !samePath(path ?? [], host.path);
    const same =
      !moved &&
      pose.storeyId === it.storeyId &&
      close(pose.point.x, it.point.x) &&
      close(pose.point.y, it.point.y) &&
      close(pose.rotation, it.rotation) &&
      close(pose.elevation, it.elevation) &&
      !it.mirrored;
    const h = moved ? { mount: { ...host, path: path ?? [] } } : {};
    if (!same) items = { ...items, [it.id]: { ...it, ...pose, ...h } };
  }
  return items === m.items ? m : { ...m, items };
}

/** Strom přihrádek po odchodu spotřebičů: `held` = přihrádky, kde ještě nějaký stojí. */
function vacated(n: SpaceNode, bay: boolean, held: ReadonlySet<string | undefined>): SpaceNode {
  if (n.kind === 'split') {
    const children = n.children.map((x) => vacated(x, bay, held));
    return children.some((x, i) => x !== n.children[i]) ? { ...n, children } : n;
  }
  if (held.has(n.id)) return n;
  if (bay && n.front === 'integrated') return { ...n, front: 'none' };
  if (!n.appliance) return n;
  const { appliance: _a, ...rest } = n;
  return rest;
}

/**
 * Skříňky, ze kterých spotřebič odešel (smazání, uvolnění, přesun): místo v lince přijde i o čelo – to neslo dveře
 * myčky, sokl zůstane; čelo pod troubou zase sahá k horní polici.
 */
export function followLeft(before: Model, m: Model): Model {
  if (before.items === m.items) return m;
  const at = (x: Model, c: string) =>
    Object.values(x.items ?? {}).flatMap((it) => (slotOf(it)?.cabinetId === c ? [slotOf(it)?.space] : []));
  const left = new Set(
    Object.values(before.items ?? {}).flatMap((it) => {
      const h = slotOf(it);
      return h && slotOf(m.items[it.id] ?? {})?.cabinetId !== h.cabinetId ? [h.cabinetId] : [];
    }),
  );
  let cabinets = m.cabinets;
  for (const id of left) {
    const c = m.cabinets[id];
    if (!c?.corpus || !c.spaces) continue;
    const spaces = vacated(c.spaces, !!c.corpus.bay, new Set(at(m, id)));
    if (spaces !== c.spaces) cabinets = { ...cabinets, [id]: rebuildCabinet(c, c.corpus, spaces) };
  }
  return cabinets === m.cabinets ? m : { ...m, cabinets };
}
