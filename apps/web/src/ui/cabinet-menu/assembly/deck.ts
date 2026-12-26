// Pracovní deska sestavy a věci na ní: která deska platí pro dnešní výběr, nad kterou skříňkou věc přijde a co na desce
// a nad ní je (varná deska, dřez, umyvadlo, digestoř).
import {
  allApplianceFacts,
  faceOf,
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

/** Věci ležící na desce. */
export const itemsOnTop = (m: Model, w: Worktop): Item[] =>
  Object.values(m.items).filter((it) => {
    const h = faceOf(it)?.host;
    return !!h && 'worktop' in h && h.worktop === w.id;
  });

export const isBuiltin = (m: Model, it: Item, key: string) => {
  const t = m.itemTypes[it.typeId];
  return !!t && sourceKey(t.source) === key;
};

/** Digestoř stojí sama: patří k desce, je-li její bod nad deskou. */
export function hoodsOver(m: Model, w: Worktop): Item[] {
  const pts = worktopGeometry(m, w)?.outline.flatMap((o) => o.outer) ?? [];
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return Object.values(m.items).filter(
    (it) =>
      it.storeyId === w.storeyId &&
      isBuiltin(m, it, 'hood') &&
      it.point.x > Math.min(...xs) - 100 &&
      it.point.x < Math.max(...xs) + 100 &&
      it.point.y > Math.min(...ys) - 100 &&
      it.point.y < Math.max(...ys) + 100,
  );
}

/** Skříňka, nad kterou věc přijde: vybraná, jinak první pod deskou, nad kterou ještě nic není. */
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
  return row.find((c) => !taken.has(c.id)) ?? row[0] ?? null;
}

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
