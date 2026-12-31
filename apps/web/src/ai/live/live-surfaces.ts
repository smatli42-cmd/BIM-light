// Plátna, ze kterých most dělá snímek (navrh-most-nazivo část 4, M2). Okno půdorysu (DrawingCanvas) a 3D okno
// (use-viewer) se tu zapíšou při vzniku a odepíšou při zániku; snímek si je tak najde bez hledání v DOM.
// `draw` vykreslí plátno hned (2D celý obraz s výběrem, úchopy a kótami; 3D jeden snímek WebGL na požádání)
// a vrátí ho, aby šel přečíst ve stejném snímku (3D bez trvalého preserveDrawingBuffer).
import { pause } from '../../platform/hidden-tab.ts';
import type { Session } from '../../session/session.ts';

export interface LiveSurface {
  readonly kind: '2d' | '3d';
  /** Řez nebo pohled, který plátno kreslí; půdorys, situace a 3D ho nemají (kreslí, co okno právě ukazuje). */
  readonly sectionId?: string;
  /** Vykreslí plátno hned a vrátí ho (čte se ve stejném snímku). */
  draw(): HTMLCanvasElement;
  /** Jen 3D: přiblíží kameru na prvky; false = žádný z nich ve scéně není. */
  fit?(ids: readonly string[]): boolean;
}

const all = new WeakMap<Session, Map<string, LiveSurface>>();

const of = (s: Session): Map<string, LiveSurface> => {
  let m = all.get(s);
  if (!m) all.set(s, (m = new Map()));
  return m;
};

/** Klíč plochy: `plan:<index okna>` nebo `3d`. */
export const planKey = (index: number) => `plan:${index}`;

/** Zapíše plochu; vrací odepsání (jen když je to pořád ta samá plocha). */
export function registerSurface(s: Session, key: string, surface: LiveSurface): () => void {
  of(s).set(key, surface);
  return () => {
    if (of(s).get(key) === surface) of(s).delete(key);
  };
}

export const liveSurface = (s: Session, key: string): LiveSurface | undefined => of(s).get(key);

/**
 * Počká, až plocha vznikne (po app_view se okno teprve vykreslí): nejvýš `ms` (i na skryté záložce).
 * `sectionId` = okno má ukazovat tento řez; plátno předchozího pohledu se nebere. Vrací plochu, nebo undefined.
 */
export async function waitSurface(
  s: Session,
  key: string,
  sectionId?: string,
  ms = 3000,
): Promise<LiveSurface | undefined> {
  const end = Date.now() + ms;
  for (;;) {
    const f = liveSurface(s, key);
    if (f && f.sectionId === sectionId) return f;
    if (Date.now() > end) return undefined;
    await pause(16);
  }
}
