// Nástroj „vložit do vnitřku“ editoru skříně (menu nábytku, maketa 1.3): obrázek v panelu nebo v paletě ho zapne,
// pod kurzorem je náhled s mírami a klik na místo věc vloží. Jen stav rozhraní (neukládá se).
import type { Id, InsideKind, SplitDir } from '@bim-light/core';
import type { Session } from './session.ts';

export interface InsideTool {
  /** Co se vkládá; join = sloučit přihrádky přes kliknutou přepážku. */
  readonly kind: InsideKind | 'join';
  /** Příčka, ke které se deska přidá (vybraná při zapnutí). */
  readonly boardId?: string | undefined;
  /** Víc naráz: počet a směr. */
  readonly count: number;
  readonly dir: SplitDir;
}

let tool: { readonly cabinetId: Id; readonly t: InsideTool } | null = null;
/** Počet a směr „Víc naráz“ si panel pamatuje i pro další vložení. */
let several: Pick<InsideTool, 'count' | 'dir'> = { count: 2, dir: 'cols' };

export const insideToolOf = (id: Id): InsideTool | null => (tool?.cabinetId === id ? tool.t : null);

/** Zapne vkládání (null = vypne). */
export function setInsideTool(s: Session, id: Id, kind: InsideTool['kind'] | null, boardId?: string) {
  tool = kind ? { cabinetId: id, t: { kind, boardId, ...several } } : null;
  s.changed();
}

/** Počet a směr „Víc naráz“. */
export function setSeveral(s: Session, patch: Partial<typeof several>) {
  several = { ...several, ...patch };
  if (tool) tool = { ...tool, t: { ...tool.t, ...several } };
  s.changed();
}
