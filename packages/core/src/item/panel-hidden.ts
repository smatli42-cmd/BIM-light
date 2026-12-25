// Panel uvnitř skříně v půdorysu (STAV-nabytek-atyp / panel 7): co při pohledu shora zakrývá dílec jeho skříně (strop
// nad panelem na příčce, police), kreslí se skrytou čarou jako zakryté dílce.
import { boardBox, cabinetFrame, toLocal } from '../cabinet/frame.ts';
import type { Model } from '../model/types.ts';
import { itemOutline, itemShape, itemTemplateOf } from './frame.ts';
import { faceOf } from './mount-types.ts';
import type { FlatShape } from './symbol.ts';
import type { Item } from './types.ts';

const EPS = 0.5;

/** Zakrývá panel shora některý dílec skříně, na které drží? */
export function panelCovered(m: Model, it: Item): boolean {
  const host = faceOf(it)?.host;
  const c = host && 'board' in host ? m.cabinets?.[host.board[0]] : undefined;
  if (!c || !itemTemplateOf(m, it)?.panel) return false;
  const f = cabinetFrame(m, c);
  const pts = itemOutline(m, it).map((p) => toLocal(f, p));
  const top = it.elevation - c.elevation + (itemShape(m, it)?.height ?? 0);
  return c.boards.some((b) => {
    const k = boardBox(b);
    return (
      k.z >= top - EPS &&
      pts.every(
        (p) => p.x >= k.x - EPS && p.x <= k.x + k.dx + EPS && p.y >= k.y - EPS && p.y <= k.y + k.dy + EPS,
      )
    );
  });
}

/** Značka zakrytého panelu: jen čáry, všechny skryté. */
export const asHidden = (shapes: readonly FlatShape[]): FlatShape[] =>
  shapes.flatMap((s) => (s.kind === 'line' ? [{ ...s, role: 'hidden' as const }] : []));
