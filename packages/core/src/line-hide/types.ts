// Skryté čáry výkresu (Revit Linework, neviditelná čára; docs/STAV-skryt-caru.md): data půdorysu a řezu. Skrývá se
// jen kresba v tom jednom výkresu, model, výkazy ani ostatní pohledy se nemění.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';

/** Úsek hrany jednoho prvku v rovině výkresu (mm modelu; v řezu x po výkrese a výška). */
export interface HiddenLinePart {
  readonly elementId: Id;
  /** Druh čáry při skrytí (obrys, pohledová hrana…) – jen pro název a hlášení, nerozhoduje o skrytí. */
  readonly role: string;
  readonly points: readonly Vec2[];
}

/** Jedna skrytá čára: díl za každý prvek, který v tom místě čáru kreslí. */
export interface HiddenLine {
  readonly id: Id;
  readonly parts: readonly HiddenLinePart[];
}
