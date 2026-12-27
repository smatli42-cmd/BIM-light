// Zapnutý nástroj v panelu nábytku a ve spodní liště: jméno funkce a co dělá klik do kresby.
import type { FurnitureAssembly } from '@bim-light/core';
import { softItem, softPiece } from '../../session/assembly-soft.ts';
import type { Session } from '../../session/session.ts';
import type { BoardJob, Cabinet } from '@bim-light/core';
import { boardCutoutPlacing } from '../../session/board-cutout-place.ts';
import { dimToolOn } from '../../session/cabinet-dim-tool.ts';
import { faceToolOf } from '../../session/cabinet-face-tool.ts';
import { insideToolOf, type InsideTool } from '../../session/cabinet-inside-tool.ts';
import { paintToolOf } from '../../session/cabinet-paint-tool.ts';
import { placeToolOf } from '../../session/item-place-tool.ts';
import { legToolOf, type LegTool } from '../../session/cabinet-leg-tool.ts';
import { FN, type FnId } from './fn-texts.ts';

/** Dlaždice, která nástroj zapíná – karta nástroje se jmenuje stejně. */
const TILE: Readonly<Record<InsideTool['kind'], FnId>> = {
  divider: 'pricka',
  fixedShelf: 'policeP',
  shortDivider: 'kratka',
  several: 'vice',
  shelf: 'policeN',
  shortShelf: 'policeCast',
  pullout: 'policeV',
  rail: 'tyc',
  railPair: 'tyc2',
  railPullout: 'tycV',
  double: 'zdvojit',
  boardLeft: 'policeL',
  boardRight: 'policePr',
  boardBoth: 'policeObe',
  freeBoard: 'volna',
  join: 'sloucit',
};
const INTO: ReadonlySet<string> = new Set(['several', 'rail', 'railPair', 'railPullout']);
const FACE = {
  add: ['Deska k ploše', 'Klikněte na plochu ve výšce, kde má deska být.'],
  split: ['Rozdělit desku', 'Klikněte na desku v místě řezu. Shift dělí druhým směrem.'],
  hole: ['Otvor nebo výřez', 'Klikněte na desku, kam otvor patří. Rozměr změníte potom.'],
} as const;

/** Nápověda nástroje vnitřku: podle toho, na co se klikne. */
export function insideHint(kind: InsideTool['kind']): string {
  if (kind === 'join') return 'Klikněte na přepážku, která má zmizet.';
  if (kind === 'double') return 'Klikněte na příčku nebo pevnou polici.';
  if (kind === 'shortDivider') return 'Klikněte pod polici, kde má příčka stát.';
  if (kind.startsWith('board')) return 'Klikněte ve výšce, kde má být.';
  if (INTO.has(kind)) return 'Klikněte do přihrádky.';
  return kind === 'divider' ? 'Klikněte, kde má stát.' : 'Klikněte ve výšce, kde má být.';
}

/** Co dělá klik s úkonem na desce. */
function jobHint(j: BoardJob): string {
  switch (j.kind) {
    case 'soft':
      return 'Vzor vybrán: klikněte na desku, dvířka nebo sedák.';
    case 'cutout':
      return 'Klikněte na desku, kam otvor patří. Míry od hran jdou i napsat.';
    case 'graphic':
      return 'Klikněte na plochu dílce. Chytá se osy a hran, míry od hran jdou i napsat.';
    case 'support':
      return 'Klikněte na desku v místě, kde pod ní má podpěra být.';
    case 'accessory':
      return 'Klikněte na místo na boku, příčce, zádech nebo čele.';
    case 'fitting':
      if (j.fitting === 'led')
        return j.whole
          ? 'Klikněte na polici, dno, strop nebo bok. Pásek vede po celé délce desky.'
          : 'Klikněte do přihrádky, nebo na její desku. Pásek vede jen v ní.';
      return j.fitting === 'hook' || j.fitting === 'hangerRail'
        ? 'Klikněte na místo na boku, příčce, zádech nebo čele.'
        : 'Klikněte na polici nebo jinou vodorovnou desku.';
  }
}

/** Co dělá klik, když je v ruce panel, díl nebo sedák. */
export function placeHint(id: string): string {
  const t = placeToolOf(id);
  if (t?.job) return jobHint(t.job);
  if (t?.pose) return 'Klikněte do mezery mezi dvěma kusy.';
  if (t?.moving) return 'Ukažte nové místo a klikněte.';
  return t?.template === 'cushionPanel'
    ? 'Klikněte na plochu. Chytá se hran, osy a sousedů.'
    : 'Ukažte plochu a klikněte.';
}

/** Přidání nohy nebo lubu stolu: klik do půdorysu desky. */
export const legHint = (t: LegTool): string =>
  t.kind === 'leg'
    ? 'Klikněte do půdorysu desky, kde má noha stát.'
    : t.across
      ? 'Klikněte do půdorysu desky, kde má lub vést napříč.'
      : 'Klikněte do půdorysu desky, kde má lub vést podél.';

export interface ToolCard {
  readonly name: string;
  readonly hint: string;
}

/** Zapnutý nástroj; null = platí výběr. */
export function toolCard(c: Cabinet): ToolCard | null {
  const place = placeToolOf(c.id);
  if (place) return { name: place.name, hint: placeHint(c.id) };
  const inside = insideToolOf(c.id);
  if (inside)
    return {
      name: FN[TILE[inside.kind]].name.replace(/\u00ad/g, ''),
      hint: insideHint(inside.kind),
    };
  const leg = legToolOf(c.id);
  if (leg)
    return {
      name: FN[leg.kind === 'leg' ? 'nohaPl' : leg.across ? 'lubPl' : 'lubPod'].name,
      hint: legHint(leg),
    };
  const face = faceToolOf(c.id);
  if (face) return { name: FACE[face][0], hint: FACE[face][1] };
  if (paintToolOf(c.id))
    return { name: 'Obarvit klikáním', hint: 'Klikejte na dílce, každý dostane vybraný dekor.' };
  if (dimToolOn(c.id)) return { name: 'Kóta', hint: 'Klikněte na body, klik mimo skříň kótu usadí.' };
  const p = boardCutoutPlacing(c.id);
  if (p) return { name: p.template ? 'Doplněk desky' : 'Výřez', hint: 'Klikněte do desky, kam patří.' };
  return null;
}

/** Nápověda spodní lišty editoru sestavy při práci s čalouněním; null = platí nápověda výběru kusů. */
export function assemblySoftHint(s: Session, a: FurnitureAssembly): string | null {
  const c = softPiece(s, a);
  if (c && placeToolOf(c.id)) return `${placeHint(c.id)} Esc ukončí.`;
  const it = softItem(s, a);
  return it && `Vybrán ${it.mark || 'díl'} – pole jsou vlevo nahoře; Delete smaže, Esc zruší výběr.`;
}
