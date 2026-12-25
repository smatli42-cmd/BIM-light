// Zápis položek kresby z rychlých voleb (okno Nastavení kót, razítko místnosti): mění se patro, které v pohledu
// platí – styl pohledu, nebo místní úprava, když ji pohled u té položky má (jinak by volba neměla účinek).
import {
  drawItem,
  styleOfView,
  type GraphicView,
  type ItemPatch,
  type ItemPatches,
  type Style,
} from '@bim-light/core';
import { oneStep } from './history.ts';
import type { Session } from './session.ts';

export type LookView = GraphicView & { readonly id: string };

/** Položky, které má pohled upravené místně. */
export const localKeys = (v: LookView, keys: readonly string[]): string[] =>
  keys.filter((k) => v.local.items?.[k] !== undefined);

/**
 * Úprava do pohledu: null = výchozí. Když má stejnou volbu nebo typ čáry nastavený styl, odebrání místní hodnoty by
 * vrátilo styl, ne výchozí – proto se tovární hodnota zapíše výslovně.
 */
function overStyle(style: Style, key: string, patch: ItemPatch): ItemPatch {
  const [own, factory] = [style.items?.[key], drawItem(key)?.defaults.medium];
  if (!patch || !own || !factory) return patch;
  const options = Object.entries(patch.options ?? {}).map(
    ([k, v]) =>
      [k, v === null && own.options?.[k] !== undefined ? (factory.options?.[k] ?? null) : v] as const,
  );
  return {
    ...patch,
    ...(patch.lineType === null && own.lineType && factory.lineType ? { lineType: factory.lineType } : {}),
    ...(options.length ? { options: Object.fromEntries(options) } : {}),
  };
}

export function setLookItems(s: Session, v: LookView, items: ItemPatches) {
  const own = new Set(localKeys(v, Object.keys(items)));
  const part = (local: boolean) => Object.entries(items).filter(([k]) => own.has(k) === local);
  const style = styleOfView(s.model.display, v);
  const inView = part(true).map(([k, p]) => [k, overStyle(style, k, p)] as const);
  const inStyle = part(false);
  const styleId = style.id;
  oneStep(s, 'Nastavení položek kresby', () => {
    if (inView.length) s.run('display.setItems', { viewId: v.id, items: Object.fromEntries(inView) });
    if (inStyle.length) s.run('display.setItems', { styleId, items: Object.fromEntries(inStyle) });
  });
}

/** Položky na výchozí ve stylu i v pohledu (jeden krok Zpět). */
export function resetLookItems(s: Session, v: LookView, keys: readonly string[]) {
  oneStep(s, 'Výchozí položky kresby', () => {
    if (localKeys(v, keys).length) s.run('display.resetItems', { viewId: v.id, keys });
    s.run('display.resetItems', { styleId: styleOfView(s.model.display, v).id, keys });
  });
}
