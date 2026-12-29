// Nástroje půdorysu ovládané myší a klávesnicí bez prohlížeče: body v mm modelu, klávesy přes tentýž řadič jako
// plátno. Pro jednotkové testy nástrojů (interaction/tools/).
import { allWalls, type Id, type Model, type Vec2 } from '@bim-light/core';
import type { RawPointer } from '../interaction/controller.ts';
import { Session } from '../session/session.ts';
import { at, attachPlan } from './house-session.ts';

type Held = Partial<Omit<RawPointer, 'x' | 'y'>>;

export function toolBench(model?: Model) {
  const s = new Session(model);
  s.viewport.resize(1600, 900);
  // 0,1 px na mm: přichycení 10 px = 100 mm.
  s.viewport.zoomToBox(-3000, -1000, 11_000, 6000);
  const { controller } = attachPlan(s);
  const raw = (x: number, y: number, held: Held = {}): RawPointer => {
    const p = s.viewport.toScreen({ x, y });
    return { ...at(p.x, p.y), ...held };
  };
  const move = (x: number, y: number, held?: Held) => controller.move(raw(x, y, held));
  const click = (x: number, y: number, held?: Held) => {
    controller.move(raw(x, y, held));
    controller.down(raw(x, y, held));
    controller.up(raw(x, y, held));
  };
  const key = (k: string, held: Held = {}) =>
    controller.key({ key: k, shift: false, ctrl: false, alt: false, ...held });
  /** Napíše znaky po jednom, zvláštní klávesy se píšou zvlášť (`key`). */
  const type = (text: string) => [...text].forEach((k) => key(k));
  /** Stěna příkazem (výchozí bod testu). */
  const wall = (start: Vec2, end: Vec2): Id => {
    const path = { kind: 'line', start, end };
    const r = s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
    if (!r.ok) throw new Error(r.error.message);
    return r.created[0] as Id;
  };
  const bad = () => s.toasts.filter((t) => t.kind === 'bad').map((t) => t.text);
  return { s, controller, move, click, key, type, wall, bad, walls: () => allWalls(s.model) };
}

/** Konce úsečky zaokrouhlené na tisíciny mm (napsané číslo je přesné až na chybu výpočtu). */
export const ends = (w: { path: { start: Vec2; end: Vec2 } } | undefined): number[] =>
  w
    ? [w.path.start.x, w.path.start.y, w.path.end.x, w.path.end.y].map((v) => Math.round(v * 1e3) / 1e3 + 0)
    : [];
