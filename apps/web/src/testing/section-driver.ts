// Ovladač okna řezu pro testy bez prohlížeče (revize 61-3): myš a klávesy v souřadnicích výkresu řezu (u, z v mm)
// ve stejném pořadí událostí, jaké posílá plátno (SectionCanvas). Zapisuje spuštěné příkazy, takže test popisuje
// chování okna, ne jeho vnitřní třídy.
import {
  buildSample,
  findSample,
  sectionShapes,
  sequentialIds,
  type Id,
  type Model,
  type Section,
  type Vec2,
} from '@bim-light/core';
import { openSection } from '../session/section-windows.ts';
import { Session } from '../session/session.ts';
import { attachSection } from './house-session.ts';

export interface Mods {
  readonly shift?: boolean;
  readonly ctrl?: boolean;
  readonly alt?: boolean;
  /** 0 levé (výchozí), 1 prostřední, 2 pravé tlačítko. */
  readonly button?: number;
}

const models = new Map<string, Model>();

/** Sezení nad ukázkou (model se staví jednou, je neměnný). */
export function sampleSession(key: string): Session {
  const sample = findSample(key);
  if (!sample) throw new Error(`Ukázka „${key}“ chybí`);
  const m = models.get(key) ?? buildSample(sample, sequentialIds());
  models.set(key, m);
  return new Session(m);
}

export function sectionNamed(m: Model, name: string): Section {
  const sec = Object.values(m.sections).find((x) => x.name === name);
  if (!sec) throw new Error(`Řez „${name}“ chybí`);
  return sec;
}

export type SectionDriver = ReturnType<typeof driveSection>;

/** Otevře řez v aktivním okně sezení a vrátí ovládání myší a klávesami. */
export function driveSection(s: Session, sectionId: Id) {
  openSection(s, sectionId);
  const { v, surface, controller, paint, canvas, ctx } = attachSection(s, sectionId, s.active);
  const runs: { name: string; params: Record<string, unknown> }[] = [];
  const run = s.run.bind(s);
  s.run = (name, params) => {
    runs.push({ name, params: params as Record<string, unknown> });
    return run(name, params);
  };
  let last: Vec2 = { x: 0, y: 0 };
  const at = (u: number, z: number) => v.toScreen({ x: u, y: z });
  const raw = (m: Mods) => ({
    ...last,
    button: m.button ?? 0,
    shift: !!m.shift,
    ctrl: !!m.ctrl,
    alt: !!m.alt,
  });

  const move = (u: number, z: number, m: Mods = {}) => {
    last = at(u, z);
    controller.move(raw({ ...m, button: 0 }));
  };
  const press = (m: Mods = {}) => controller.down(raw(m));
  const release = (m: Mods = {}) => controller.up(raw(m));
  const click = (u: number, z: number, m: Mods = {}) => (move(u, z, m), press(m), release(m));
  const key = (k: string, m: Mods = {}) =>
    controller.key({ key: k, shift: !!m.shift, ctrl: !!m.ctrl, alt: !!m.alt });
  return {
    s,
    v,
    runs,
    canvas,
    paint,
    move,
    press,
    release,
    click,
    key,
    /** Tažení: stisk, půl cesty, cíl, puštění. */
    drag(a: Vec2, b: Vec2, m: Mods = {}) {
      move(a.x, a.y, m);
      press(m);
      move((a.x + b.x) / 2, (a.y + b.y) / 2, m);
      move(b.x, b.y, m);
      release(m);
    },
    dbl(u: number, z: number) {
      click(u, z);
      click(u, z);
      controller.dblclick(raw({}));
    },
    type: (text: string) => [...text].forEach((k) => key(k)),
    /** Názvy příkazů od posledního dotazu. */
    names: () => runs.splice(0).map((r) => r.name),
    /** Pole trackeru u kurzoru („popis: hodnota“). */
    tracker: () => (surface.tool.tracker() ?? []).map((f) => `${f.label}: ${f.value}`),
    /** Předvýběr pod kurzorem. */
    lit: () => [...(surface.tool.overlay().hover ?? [])],
    card: () => surface.tool.hoverTab?.() ?? null,
    hint: () => surface.tool.hint(),
    overlay: () => surface.tool.overlay(),
    surface,
    leave: () => controller.leave(),
    /** Počet kreslicích volání plátna (překreslilo se?). */
    canvasCalls: () => Object.values(ctx.calls).reduce((a, b) => a + b, 0),
    /** Popis přichycení, který kreslení hlásí prohlížečovým testům. */
    snap() {
      paint();
      return canvas.dataset['snap'] ?? '';
    },
    /** Vybrané druhy a jejich id (bez prázdných). */
    picked: () => Object.fromEntries(Object.entries(s.selection.byKind()).filter(([, l]) => l?.length)),
  };
}

/** Obálka nejbližší plochy prvku na výkrese řezu. */
export function shapeBox(m: Model, sectionId: Id, id: Id) {
  const sec = m.sections[sectionId];
  const all = sec ? sectionShapes(m, sec).filter((x) => x.id === id) : [];
  const near = [...all].sort((a, b) => a.depth - b.depth)[0];
  const pts = near?.shapes.flatMap((sh) => sh.outer) ?? [];
  if (!pts.length) throw new Error('Prvek v řezu není vidět');
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const [u0, u1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { u0, u1, z0, z1, u: (u0 + u1) / 2, z: (z0 + z1) / 2 };
}
