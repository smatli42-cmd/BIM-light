// Plovoucí prvek u kurzoru (karta, tracker, paleta) zůstane celý uvnitř okna výkresu: když by přesáhl
// pravý nebo dolní okraj, překlopí se na druhou stranu kotvy (koncepce rozhraní, část 2 I). Karta prvku se
// navíc vyhne vybraným prvkům (revize rozhraní R5).
import type { Vec2 } from '@bim-light/core';
import { useLayoutEffect, useRef } from 'preact/hooks';

/** Poloha levého horního rohu: vpravo dole od kotvy, u okraje překlopená. Čistá funkce (testovatelná). */
export function placeNear(at: Vec2, off: Vec2, size: Vec2, room: Vec2): Vec2 {
  const x = at.x + off.x + size.x > room.x ? at.x - off.x - size.x : at.x + off.x;
  const y = at.y + off.y + size.y > room.y ? at.y - off.y - size.y : at.y + off.y;
  return { x: Math.max(0, x), y: Math.max(0, y) };
}

/** O kolik px posunout nabídku svisle, aby byla celá v okně; vyšší než okno začíná u horního okraje. */
export function shiftInside(top: number, bottom: number, room: number, edge = 8): number {
  const up = Math.min(0, room - edge - bottom);
  return Math.max(up, edge - top);
}

/** Obdélník v px rodiče. */
export interface ScreenRect {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

const inside = (p: Vec2, size: Vec2, room: Vec2) =>
  p.x >= 0 && p.y >= 0 && p.x + size.x <= room.x && p.y + size.y <= room.y;
const overlaps = (p: Vec2, size: Vec2, r: ScreenRect) =>
  p.x < r.x1 && p.x + size.x > r.x0 && p.y < r.y1 && p.y + size.y > r.y0;

/**
 * Jako placeNear, ale karta nezakryje obdélník `avoid` (vybrané prvky s uzly; revize rozhraní R5): zkusí čtyři
 * rohy u kotvy, pak místa vedle obdélníku (vpravo, vlevo, pod, nad); nic se nevejde → placeNear.
 */
export function placeAway(at: Vec2, off: Vec2, size: Vec2, room: Vec2, avoid: ScreenRect | null): Vec2 {
  if (!avoid) return placeNear(at, off, size, room);
  const right = at.x + off.x;
  const left = at.x - off.x - size.x;
  const below = at.y + off.y;
  const above = at.y - off.y - size.y;
  const ty = Math.min(Math.max(0, below), Math.max(0, room.y - size.y));
  const tx = Math.min(Math.max(0, right), Math.max(0, room.x - size.x));
  const tries: Vec2[] = [
    { x: right, y: below },
    { x: right, y: above },
    { x: left, y: below },
    { x: left, y: above },
    { x: avoid.x1, y: ty },
    { x: avoid.x0 - size.x, y: ty },
    { x: tx, y: avoid.y1 },
    { x: tx, y: avoid.y0 - size.y },
  ];
  const ok = tries.find((p) => inside(p, size, room) && !overlaps(p, size, avoid));
  return ok ?? placeNear(at, off, size, room);
}

/** Ref pro plovoucí prvek; po vykreslení ho umístí u kotvy uvnitř rodiče (mimo `avoid`, je-li zadán). */
export function useKeepInside<T extends HTMLElement>(
  at: Vec2 | null,
  off: Vec2,
  avoid: ScreenRect | null = null,
) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.offsetParent as HTMLElement | null;
    if (!el || !parent || !at) return;
    const p = placeAway(
      at,
      off,
      { x: el.offsetWidth, y: el.offsetHeight },
      { x: parent.clientWidth, y: parent.clientHeight },
      avoid,
    );
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
  });
  return ref;
}
