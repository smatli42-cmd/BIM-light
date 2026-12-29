// Pracovní deska sestavy a věci na ní: která deska platí pro dnešní výběr, nad kterou skříňkou věc přijde a co na desce
// a nad ní je (varná deska, dřez, umyvadlo, digestoř).
import {
  allApplianceFacts,
  faceOf,
  itemsOnTop,
  orderedMembers,
  sourceKey,
  worktopGeometry,
  worktopsOfAssembly,
  type Cabinet,
  type FurnitureAssembly,
  type Id,
  type Item,
  type Model,
  type Worktop,
} from '@bim-light/core';
import { assemblyPick, assemblyPicks, setAssemblyPick } from '../../../session/assembly-editor.ts';
import { openAsmPage } from '../../../session/assembly-menu.ts';
import { holdSoft, softItem } from '../../../session/assembly-soft.ts';
import { setPlaceTool } from '../../../session/item-place-tool.ts';
import type { Session } from '../../../session/session.ts';

export { hoodsOver, itemsOnTop } from '@bim-light/core';

export interface Asm {
  readonly s: Session;
  readonly a: FurnitureAssembly;
}

/** Deska pro dnešní výběr: vybraná, nad vybraným kusem, pod vybranou věcí, jinak první. */
export function topOf({ s, a }: Asm): Worktop | null {
  const all = worktopsOfAssembly(s.model, a);
  const pick = assemblyPick(a.id);
  const h = faceOf(softItem(s, a) ?? {})?.host;
  const on = h && 'worktop' in h ? h.worktop : null;
  return (
    all.find((w) => w.id === pick || w.id === on) ??
    all.find((w) => !!pick && w.cabinetIds.includes(pick)) ??
    (pick && s.model.cabinets[pick] && !s.model.cabinets[pick]?.shared ? null : (all[0] ?? null))
  );
}

export const isBuiltin = (m: Model, it: Item, key: string) => {
  const t = m.itemTypes[it.typeId];
  return !!t && sourceKey(t.source) === key;
};

/**
 * Skříňka, nad kterou věc přijde: vybraná, jinak první pod deskou, nad kterou ještě nic není. Napřed hlavní řada
 * (jako čelo sestavy), ať se deska do L při dalším kusu neotočí (zkušební stavby 5-3).
 */
export function under({ s, a }: Asm, w: Worktop): Cabinet | null {
  const m = s.model;
  const pick = assemblyPicks(a.id).find((id) => w.cabinetIds.includes(id));
  if (pick) return m.cabinets[pick] ?? null;
  const taken = new Set<Id | undefined>(
    itemsOnTop(m, w).map((it) => {
      const h = faceOf(it)?.host;
      return h && 'worktop' in h ? h.cabinet : undefined;
    }),
  );
  const row = orderedMembers(m, a).filter((c) => w.cabinetIds.includes(c.id));
  const main = m.cabinets[a.memberIds[0] ?? '']?.angle;
  const front = row.filter((c) => main !== undefined && sameWay(c.angle, main));
  return front.find((c) => !taken.has(c.id)) ?? front[0] ?? row[0] ?? null;
}

/** Stejné natočení (°) bez ohledu na celé otáčky. */
const sameWay = (a: number, b: number) => Math.cos(((a - b) * Math.PI) / 180) > 1 - 1e-6;

/** Vybere desku a otevře její stránku; bez desky řekne, co udělat dřív. */
export function onTop(x: Asm, page: string | null): Worktop | null {
  const w = topOf(x);
  if (!w) {
    x.s.toast('Nejdřív položte pracovní desku – dlaždice Pracovní deska.', 'bad');
    return null;
  }
  setAssemblyPick(x.s, x.a.id, w.id);
  openAsmPage(x.s, x.a, page, 'nastavit');
  return w;
}

export const DECK = {
  varna: ['hob', 'Varná deska'],
  drez: ['sink', 'Dřez'],
  umyvadlo: ['washbasinTop', 'Umyvadlo na desku'],
} as const;

/** Varná deska, dřez nebo umyvadlo do ruky: klik v rozvinuté pracovní desce je položí. */
export function takeOnTop(x: Asm, tile: keyof typeof DECK) {
  const { s, a } = x;
  const w = topOf(x);
  const c = w && under(x, w);
  if (!w || !c) return void onTop(x, null);
  const [template, name] = DECK[tile];
  holdSoft(a, c.id);
  setPlaceTool(s, c.id, {
    ...{ tile, template, name, params: {}, angle: 0 },
    face: { host: { worktop: w.id, cabinet: c.id }, side: 'top' },
  });
}

/** Zpráva niky spotřebičů ve skříňce („trouba potřebuje niku…“). */
export const appliancesIn = (m: Model, id: Id) => allApplianceFacts(m).filter((f) => f.cabinetId === id);

/** Výška horní hrany desky nad podlahou podlaží (mm). */
export function topHeight(m: Model, w: Worktop): number {
  const g = worktopGeometry(m, w);
  return g ? Math.round(g.z1 - (m.storeys[w.storeyId]?.elevation ?? 0)) : 0;
}
