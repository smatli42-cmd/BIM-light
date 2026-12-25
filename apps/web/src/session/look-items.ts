// Zápis položek kresby z rychlých voleb (okno Nastavení kót, razítko místnosti): mění se patro, které v pohledu
// platí – styl pohledu, nebo místní úprava, když ji pohled u té položky má (jinak by volba neměla účinek).
import { styleOfView, type GraphicView, type ItemPatches } from '@bim-light/core';
import { oneStep } from './history.ts';
import type { Session } from './session.ts';

export type LookView = GraphicView & { readonly id: string };

/** Položky, které má pohled upravené místně. */
export const localKeys = (v: LookView, keys: readonly string[]): string[] =>
  keys.filter((k) => v.local.items?.[k] !== undefined);

export function setLookItems(s: Session, v: LookView, items: ItemPatches) {
  const own = new Set(localKeys(v, Object.keys(items)));
  const part = (local: boolean) => Object.entries(items).filter(([k]) => own.has(k) === local);
  const [inView, inStyle] = [part(true), part(false)];
  const styleId = styleOfView(s.model.display, v).id;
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
