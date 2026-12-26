// Vestavěný spotřebič za posuvnými dveřmi (docs/navrh-posuvne-dvere.md 4): tělo i madlo musí zůstat za křídly. Když do
// nich zasahuje, skříň to jen ohlásí – program sám nic neposouvá.
import { cabinetSlide, slidingMount } from '../cabinet/sliding.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { itemShape } from '../item/frame.ts';
import { slotOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import { typeTemplate } from '../item/template-for.ts';
import type { Model } from '../model/types.ts';
import { bodyDepth, hostPath, hostSlot, spaceLabel } from './host.ts';

/** Nejmenší přesah, který už je střet (mm). */
const TOUCH = 0.5;

/** O kolik mm spotřebič zasahuje do dveří; 0 = je za nimi, nebo skříň posuvné dveře nemá. */
function reach(m: Model, it: Item, c: Cabinet): number {
  const slide = cabinetSlide(c);
  const host = slotOf(it);
  const slot = host && slide && hostSlot(m, host);
  const shape = slot && itemShape(m, it);
  if (!c.sliding || !slide || !slot || !shape?.boxes.length) return 0;
  // Mezi boky končí dveře za kolejnicemi, před korpusem zadní plochou zadního křídla.
  const rear = slidingMount(c.sliding) === 'front' ? slide.body - slide.setback : slide.inner;
  // Kus má hloubku od zadní hrany; před líc korpusu vyčnívá čelo a madlo.
  const out = Math.max(...shape.boxes.map((b) => b.y + b.dy)) - bodyDepth(m, it);
  const front = slot.y0 - out;
  return Math.max(0, rear - front);
}

/** Upozornění spotřebiče `it`; null = dveře o něj nezavadí. */
export function slidingClash(m: Model, it: Item): string | null {
  const host = slotOf(it);
  const c = host && m.cabinets?.[host.cabinetId];
  const t = m.itemTypes?.[it.typeId];
  const over = c && t?.appliance ? reach(m, it, c) : 0;
  if (!host || !t || over <= TOUCH) return null;
  const what = typeTemplate(m, t).name.toLowerCase();
  const place = spaceLabel(hostPath(m, host) ?? host.path);
  return (
    `Přihrádka ${place}: ${what} zasahuje ${Math.ceil(over).toLocaleString('cs-CZ')} mm do posuvných dveří, křídla by ` +
    'do něj narazila. Dej spotřebič jinam, nebo skříni zvol jiné dveře.'
  );
}

/** Upozornění všech spotřebičů skříně. */
export const slidingClashes = (m: Model, c: Cabinet): string[] =>
  c.sliding
    ? Object.values(m.items ?? {}).flatMap((it) =>
        slotOf(it)?.cabinetId === c.id ? (slidingClash(m, it) ?? []) : [],
      )
    : [];
