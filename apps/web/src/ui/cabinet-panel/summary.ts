// Souhrny skupin panelu skříně hodnotami (příručka vzhledu 5). Čisté funkce nad skříní – testuje je vitest.
import {
  CABINET_HANDLE_NAMES,
  handleKindOf,
  cabinetBox,
  drawerCount,
  laidSpaces,
  type Cabinet,
  type CabinetSpace,
  type DoorHinge,
  type GridPath,
  type Model,
} from '@bim-light/core';

export type GroupKey = 'rozmery' | 'sokl' | 'vnitrek' | 'cela' | 'vzhled' | 'listy' | 'mat' | 'adv';

/** 1 přihrádka, 2 přihrádky, 5 přihrádek. */
export const plural = (n: number, a: string, b: string, c: string) =>
  `${n} ${n === 1 ? a : n > 1 && n < 5 ? b : c}`;

export interface Leaf {
  readonly path: GridPath;
  readonly panel: CabinetSpace;
}

/** Přihrádky skříně zleva doprava a shora dolů (listy stromu dělení). */
export const leavesOf = (c: Cabinet): readonly Leaf[] =>
  laidSpaces(c).spaces.map((x) => ({ path: x.path, panel: x.panel }));

const samePath = (a: GridPath, b: GridPath) => a.length === b.length && a.every((v, i) => v === b[i]);

/** Vybraná přihrádka panelu: první vybraná v kresbě (je-li přihrádkou, ne dělením), jinak první. */
export function currentLeaf(c: Cabinet, picked: readonly GridPath[]): number {
  const all = leavesOf(c);
  const i = all.findIndex((l) => picked.some((p) => samePath(p, l.path)));
  return Math.max(0, i);
}

const DOOR_NAMES: Readonly<Record<DoorHinge, string>> = {
  left: 'dvířka, pant vlevo',
  right: 'dvířka, pant vpravo',
  top: 'výklop nahoru',
  bottom: 'sklopná dvířka',
};

export function frontName(sp: CabinetSpace): string {
  if (sp.front === 'door') return DOOR_NAMES[sp.hinge ?? 'left'];
  if (sp.front === 'drawers') return plural(drawerCount(sp), 'zásuvka', 'zásuvky', 'zásuvek');
  const names = {
    none: 'otevřená',
    doors: 'pár dvířek',
    filler: 'pevná výplň',
    integrated: 'čelo spotřebiče',
  };
  return names[sp.front];
}

export function insideName(sp: CabinetSpace): string {
  if (sp.front === 'drawers') return 'zásuvky';
  const shelves = sp.shelves ? plural(sp.shelves, 'police', 'police', 'polic') : 'bez polic';
  return sp.rails?.length ? `${shelves} a tyč` : shelves;
}

function dims(c: Cabinet): string {
  if (c.corpus) return `${c.corpus.width} × ${c.corpus.height} × ${c.corpus.depth}`;
  const b = cabinetBox(c);
  return `${Math.round(b.dx)} × ${Math.round(b.dz)} × ${Math.round(b.dy)}`;
}

function plinth(c: Cabinet): string {
  const h = c.corpus?.plinth ?? 0;
  if (h <= 0) return 'bez soklu';
  const names = { recessed: 'zapuštěný', flush: 'předsazený', legs: 'na nožkách' };
  return `${h} mm, ${names[c.corpus?.plinthStyle ?? 'recessed']}`;
}

function look(m: Model, c: Cabinet): string {
  const first = leavesOf(c).find((l) => ['door', 'doors', 'drawers'].includes(l.panel.front));
  if (!first) return 'skříň nemá čela';
  const sp = first.panel;
  const style = (sp.styleId && m.frontStyles[sp.styleId]?.name) || (sp.glazing ? 'Prosklená' : 'Hladké');
  const kind = handleKindOf(m, sp.handle);
  const handle = kind ? CABINET_HANDLE_NAMES[kind] : 'bez úchytky';
  return `${style}, ${handle}`;
}

function fillers(c: Cabinet): string {
  const f = c.corpus?.fillers ?? {};
  const parts = [f.left && `vlevo ${f.left}`, f.top && `nahoře ${f.top}`, f.right && `vpravo ${f.right}`];
  return parts.filter(Boolean).join(', ') || 'bez lišt';
}

const matName = (m: Model, c: Cabinet, role: 'carcass' | 'door') => {
  const id = c.roles[role]?.materialId;
  return (id && m.materials[id]?.name) || 'bez materiálu';
};

/** Souhrn skupiny pod jejím názvem (Rozměry „1000 × 900 × 450“, Sokl „80 mm, zapuštěný“…). */
export function groupSummary(m: Model, c: Cabinet, g: GroupKey): string {
  const all = leavesOf(c);
  switch (g) {
    case 'rozmery':
      return dims(c);
    case 'sokl':
      return plinth(c);
    case 'vnitrek':
      return `${plural(all.length, 'přihrádka', 'přihrádky', 'přihrádek')}: ${all.map((l) => insideName(l.panel)).join(' | ')}`;
    case 'cela':
      return all.map((l) => frontName(l.panel)).join(' | ');
    case 'vzhled':
      return look(m, c);
    case 'listy':
      return fillers(c);
    case 'mat':
      return `${matName(m, c, 'carcass')}, čela ${matName(m, c, 'door')}`;
    case 'adv':
      return 'šikmina, poloha, kování, profily';
  }
}
