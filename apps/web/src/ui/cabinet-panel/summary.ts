// Panel editoru skříně podle R7 A: skupiny akordeonu a jejich souhrny hodnotami
// (příručka vzhledu 5 – řádek sekce: název a pod ním souhrn). Čisté funkce nad skříní – testuje je vitest.
import {
  CABINET_HANDLE_NAMES,
  handleKindOf,
  cabinetBox,
  drawerCount,
  laidSpaces,
  spacesOf,
  type Cabinet,
  type CabinetSpace,
  type GridPath,
  type Model,
} from '@bim-light/core';

export type GroupKey = 'rozmery' | 'sokl' | 'vnitrek' | 'cela' | 'vzhled' | 'listy' | 'mat' | 'adv';

export const GROUPS: readonly (readonly [GroupKey, string])[] = [
  ['rozmery', 'Rozměry'],
  ['sokl', 'Sokl'],
  ['vnitrek', 'Vnitřek'],
  ['cela', 'Čela'],
  ['vzhled', 'Vzhled čel'],
  ['listy', 'Dolištování'],
  ['mat', 'Materiály'],
  ['adv', 'Podrobnosti'],
];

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

/**
 * Počet přihrádek vedle sebe pro krokovač: jedna přihrádka = 1, dělení svisle na samé přihrádky = počet
 * dílů. Složitější dělení (vnořené, vodorovné) krokovač neumí – null, upraví se v liště nad výkresem.
 */
export function columnsOf(c: Cabinet): number | null {
  const root = spacesOf(c);
  if (root.kind === 'panel') return 1;
  if (root.dir !== 'cols' || root.children.some((n) => n.kind !== 'panel')) return null;
  return root.children.length;
}

/**
 * Krokovač smí počet měnit jen u stejných přihrádek s rovnými šířkami: mění ho sloučením a novým dělením,
 * takže by obsah dalších přihrádek ztratil. Jinak se dělení upraví tlačítky Rozdělit přihrádku nebo v paletě.
 */
export function columnsStep(c: Cabinet): number | null {
  const n = columnsOf(c);
  const root = spacesOf(c);
  if (n === null || root.kind === 'panel') return n;
  const same = (sp: CabinetSpace) => JSON.stringify({ ...sp, id: undefined });
  const first = same(root.children[0] as CabinetSpace);
  const uniform = root.children.every((sp) => same(sp as CabinetSpace) === first);
  return uniform && root.sizes.every((v) => v === null) ? n : null;
}

/** Počet sloupců k zobrazení v krokovači – i u dělení, které krokovač měnit neumí. */
export function columnsShown(c: Cabinet): number {
  const root = spacesOf(c);
  return root.kind === 'split' && root.dir === 'cols' ? root.children.length : 1;
}

export function frontName(sp: CabinetSpace): string {
  if (sp.front === 'door') return `dvířka, pant ${sp.hinge === 'right' ? 'vpravo' : 'vlevo'}`;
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

/** Skříň má aspoň jedno čelo, které jde otevírat (dvířka nebo zásuvky). */
export const hasFronts = (c: Cabinet) =>
  leavesOf(c).some((l) => ['door', 'doors', 'drawers'].includes(l.panel.front));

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
