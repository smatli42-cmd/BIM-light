// Krátká stěna z napsaného čísla (návrhy 12-30 A5): „4“ jsou 4 mm, často ale 4 m. Stěna vznikne, hláška to řekne
// a nabídne tisícinásobek. Platí jen pro napsanou délku; stěna mezi dvěma úchyty hlášku nedostane.
import { findWall, groupThousands, numberText, parseNumber, type Id, type Path } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { rolledBack, type Chain, type ChainStep } from './wall-chain.ts';
import { endDirection } from './wall-segment.ts';

type LinePath = Extract<Path, { kind: 'line' }>;

/** Kratší napsaná délka (mm) je nejspíš v metrech. */
const SHORT = 50;

/** Napsaná délka, která stojí za hlášku; jinak null. */
export function shortTyped(s: Session): number | null {
  const v = s.typed.len === '' ? Number.NaN : parseNumber(s.typed.len);
  return v > 0 && v < SHORT ? v : null;
}

/** Úsečka ze stejného počátku stejným směrem s délkou `to` (mm). */
function lengthened(path: LinePath, to: number): LinePath {
  const { start, end } = path;
  const k = to / Math.hypot(end.x - start.x, end.y - start.y);
  return { ...path, end: { x: start.x + (end.x - start.x) * k, y: start.y + (end.y - start.y) * k } };
}

export interface ShortWall {
  readonly chain: Chain;
  readonly step: ChainStep;
  readonly wallId: Id;
  readonly path: Path;
  /** Podlaží stěny: po přepnutí jinam se stěna nekreslí znovu, jen prodlouží. */
  readonly storeyId: Id;
  readonly typed: number;
  /** Nakreslí stěnu řetězu znovu s jinou osou; false = příkaz neprošel. */
  readonly redraw: (path: Path) => boolean;
}

/** Řekne, jak je stěna krátká, a nabídne délku v metrech. */
export function offerLonger(s: Session, w: ShortWall) {
  const to = Math.round(w.typed * 1000);
  s.toast(`Stěna je dlouhá ${numberText(w.typed)} mm. Míry jsou v milimetrech.`, 'ok', {
    label: `Změnit na ${groupThousands(String(to))}`,
    run: () => lengthen(s, w, to),
  });
}

/** Řada pokračuje od skutečného konce své poslední stěny: prodloužení ho mohlo posunout i s rohem. */
function followEnd(s: Session, chain: Chain) {
  const wall = chain.lastWallId ? findWall(s.model, chain.lastWallId) : undefined;
  if (!wall) return;
  Object.assign(chain, { pt: wall.path.end, prevDir: endDirection(wall.path) });
  s.changed();
}

function lengthen(s: Session, w: ShortWall, to: number) {
  const { chain, step, wallId, path } = w;
  if (path.kind !== 'line') return;
  if (!s.model.elements[wallId]) return s.toast('Stěna už v projektu není.', 'bad');
  const longer = lengthened(path, to);
  const last = chain.stack.at(-1) === step;
  if (last && w.storeyId === s.storeyId && rolledBack(s, step)) {
    // Nakreslení se nahradí: jeden krok Zpět vrátí stav před stěnou.
    chain.stack.pop();
    chain.count--;
    Object.assign(chain, { pt: step.pt, prevDir: step.prevDir, lastWallId: step.lastWallId });
    if (chain.count === 0) chain.firstWallId = null;
    if (!w.redraw(longer)) w.redraw(path);
    return s.changed();
  }
  // Mezitím proběhlo něco dalšího: změna délky je vlastní krok.
  const r = s.run('wall.setLength', { wallId, end: 'end', length: to, face: 'axis' });
  if (r.ok) followEnd(s, chain);
}
