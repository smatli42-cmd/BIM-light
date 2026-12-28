// Jedna dočasná kóta na obrazovce: kótovací a odkazové čáry, číslo nad čarou, kolečko a trojúhelník (katalog
// kreslení, část 3). Co se kótuje, rozhoduje temp-layout.ts.
import {
  add,
  formatLength,
  mul,
  norm,
  sub,
  type OutlineTempDimension,
  type TempDimension,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../session/session.ts';
import { uiPx } from '../session/ui-scale.ts';
import { screenText, type ScreenRect } from './screen.ts';

export interface TempDimView {
  readonly key: string;
  /** Kóta stěny / otvoru ve stěně, nebo obrysu desky / otvoru v desce. */
  readonly temp: TempDimension | OutlineTempDimension;
  /** Kótovací čára v px. */
  readonly a: Vec2;
  readonly b: Vec2;
  readonly ext: readonly (readonly [Vec2, Vec2])[];
  readonly text: string;
  readonly textAt: Vec2;
  readonly angle: number;
  readonly textRect: ScreenRect;
  /** Kolečko „udělat trvalou kótu“ (jen u rovnoběžných líců). */
  readonly pin: Vec2 | null;
  /** Trojúhelník u konce, který se hýbe při zadání délky. */
  readonly lenEnd: Vec2 | null;
  /** Změna čísla jinak než podle druhu kóty (odstup výřezu – cutout.place). */
  readonly edit?: (value: number) => void;
  /** Číslo smí být i 0 (přirazit nábytek ke stěně). */
  readonly zero?: boolean;
  /** Míra, která se právě píše: číslo v rámečku. */
  readonly active?: boolean;
  /** Místa, kde stisk patří prvku, ne čáře kóty (kóta od osy jde středem značky). */
  readonly body?: readonly ScreenRect[];
  /** Střed značky prvku na obrazovce (elektro, zařízení v podhledu). */
  readonly center?: Vec2 | null;
  /** Výchozí bod a směr posunu čáry (mm) pro tažení. */
  readonly base: Vec2;
  readonly shiftDir: Vec2;
}

export const tempKey = (t: TempDimension | OutlineTempDimension) => {
  if (t.kind === 'outline') return `ol-${t.side}`;
  return t.kind === 'length' ? 'len' : `x-${t.own.openingId ? 'o-' : ''}${t.own.face}`;
};

type CrossLike = Extract<TempDimension, { kind: 'cross' }> | OutlineTempDimension;

/** Vlastní klíč odsazení čáry a číslo pod čarou (když nad ní překáží popiska). */
export interface CrossLook {
  readonly key?: string;
  readonly below?: boolean;
}

export function crossView(s: Session, t: CrossLike, face: Vec2, look: CrossLook = {}): TempDimView {
  const key = look.key ?? tempKey(t);
  const off = s.tempOffsets[key] ?? 0;
  const A = add(t.from, mul(face, off));
  const B = add(t.to, mul(face, off));
  const pinned = t.parallel && (t.kind !== 'outline' || t.own !== null);
  return finish(s, key, t, A, B, [t.from, t.to], face, pinned, look.below ? -TEXT_GAP : TEXT_GAP);
}

/** Střed čísla od kótovací čáry (px). */
const TEXT_GAP = 9;

export function finish(
  s: Session,
  key: string,
  temp: TempDimension | OutlineTempDimension,
  A: Vec2,
  B: Vec2,
  feet: [Vec2, Vec2],
  shiftDir: Vec2,
  pinned: boolean,
  textGap = TEXT_GAP,
): TempDimView {
  const v = s.viewport;
  const a = v.toScreen(A);
  const b = v.toScreen(B);
  const ext: [Vec2, Vec2][] = [];
  if (Math.hypot(feet[0].x - A.x, feet[0].y - A.y) > 1) ext.push([v.toScreen(feet[0]), a]);
  if (Math.hypot(feet[1].x - B.x, feet[1].y - B.y) > 1) ext.push([v.toScreen(feet[1]), b]);
  const text = formatLength(temp.value);
  const st = screenText(a, b, text, uiPx(12), textGap);
  const pin = pinned ? add(st.at, mul(st.dir, st.width / 2 + 14)) : null;
  const end = s.lenEnd === 'start' ? a : b;
  const away = norm(sub(end, s.lenEnd === 'start' ? b : a));
  const lenEnd = temp.kind === 'length' ? add(end, mul(away, 12)) : null;
  return {
    key,
    temp,
    a,
    b,
    ext,
    text,
    textAt: st.at,
    angle: st.angle,
    textRect: st.rect,
    pin,
    lenEnd,
    base: feet[0],
    shiftDir,
  };
}
