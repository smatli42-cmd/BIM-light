// Fakta anotací řezu pro funkci grafiky: výškové kóty a úrovně (kategorie kót), značka řezu (značky).
import type { Id } from '../ids/index.ts';
import type { Category } from '../model/categories.ts';
import type { ElementFacts } from '../style/conditions.ts';
import type { LayerSubject } from '../style/layer-tree.ts';

/** `layer` a `groupId` = předmět stromu a skupina anotací pro stav Šedá (H1b); chybí = podle kategorie. */
export const annotationFacts = (
  id: Id,
  category: Category,
  layer?: LayerSubject,
  groupId?: Id,
): ElementFacts => ({
  id,
  category,
  discipline: '',
  status: '',
  variant: 'main',
  typeId: '',
  materialIds: [],
  ...(layer ? { layer } : {}),
  ...(groupId ? { annotationLayerId: groupId } : {}),
});
