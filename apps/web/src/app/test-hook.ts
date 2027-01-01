// Okno do aplikace pro prohlížečové testy (Playwright): čtení modelu, převod mm → px
// a příprava scény příkazy z registru. Data mění zase jen příkazy (základ 6).
import type { Model, Vec2 } from '@bim-light/core';
import { gripViews, permDimViews, slabGripViews } from '../interaction/hits.ts';
import { joinMarkers } from '../interaction/join-markers.ts';
import { tempDimViews } from '../interaction/temp-layout.ts';
import { windowFlipGrips } from '../interaction/tools/select/window-flip.ts';
import type { Overlay } from '../interaction/types.ts';
import type { Session } from '../session/session.ts';
import { requestCrash } from '../ui/guard/crash-probe.ts';

interface Px {
  x: number;
  y: number;
}

/** Sezení po prvním zobrazení: plátno poslouchá a výkres je přiblížený na svou velikost. */
const opened = new WeakSet<Session>();
export const markOpened = (s: Session) => void opened.add(s);

export interface TestHook {
  /** Stránka je po načtení usazená: body z `toPage` se už samy neposunou. */
  opened(): boolean;
  /** Zkušební pád části rozhraní (hranice chyb, základ 35d). */
  crashPart(name: string): void;
  model(): Model;
  /** Bod v mm modelu → px na stránce (pro kliknutí myší). */
  toPage(x: number, y: number): Vec2;
  overlay(): Overlay;
  /** Dočasné kóty: číslo, kolečko a trojúhelník v px stránky. */
  temps(): { key: string; value: number; text: Px; pin: Px | null; lenEnd: Px | null; line: Px }[];
  /** Trvalé kóty: číslo, zámek a bod na čáře v px stránky. */
  perms(): { id: string; text: Px; lock: Px; line: Px }[];
  grips(): { end: string; at: Px }[];
  /** Úchopy obrysů a konců (desky, schodiště, nábytek, konce společných dílů) v px stránky. */
  slabGrips(): { kind: string; index: number; at: Px }[];
  /** Vybere skříně (jako klik; výběr není data modelu). */
  /** Vybere trámy podle id (panel vlastností trámů). */
  pickBeams(ids: string[]): void;
  /** Vybere okna a dveře podle id (Editor typů – kopie pro vybrané kusy). */
  pickOpenings(ids: string[]): void;
  pickCabinets(ids: string[]): void;
  /** Vybere pracovní desky (jako klik). */
  pickWorktops(ids: string[]): void;
  /** Šipky přehození vybraného okna (vně / uvnitř = side, levé / pravé = hand) v px stránky. */
  flips(): { what: string; at: Px }[];
  joinMarkers(): { wallId: string; end: string; style: string; at: Px }[];
  lenEnd(): string;
  scale(): number;
  run(name: string, params: unknown): readonly string[];
  /** Dotaz z registru (jen čtení), jako AI. */
  query(name: string, params: unknown): unknown;
  selection(): {
    walls: string[];
    dims: string[];
    openings: string[];
    slabs: string[];
    roofs: string[];
    beams: string[];
    stairs: string[];
    railings: string[];
    slabOpenings: string[];
    rooms: string[];
    /** Vybraný líc stěny v místnosti (povrchy). */
    face: { roomId: string; wallId: string; side: string } | null;
    /** Celý výběr po klíčích výběru z registru (jen neprázdné druhy). */
    kinds: Record<string, readonly string[]>;
  };
  tool(): string;
  storeyId(): string;
  viewId(): string;
  /** Index aktivního okna (koncepce rozhraní, část 2 E). */
  activeWindow(): number;
  typeId(name: string): string;
  /** Nastaví zvětšení a polohu počátku (px na mm, počátek v px). */
  setView(s: number, ox: number, oy: number): void;
}

declare global {
  interface Window {
    __bim?: TestHook;
  }
}

const centre = (r: { x: number; y: number; w: number; h: number }) => ({
  x: r.x + r.w / 2,
  y: r.y + r.h / 2,
});

/** Trvalé kóty v px stránky (číslo, zámek, bod na čáře). */
function permsOf(s: Session, page: (p: Px) => Px) {
  return permDimViews(s).map((d) => {
    const [a, b] = d.segs[0] ?? [d.lock, d.lock];
    return {
      id: d.id,
      text: page(centre(d.textRect)),
      lock: page(d.lock),
      line: page({ x: (a.x * 3 + b.x) / 4, y: (a.y * 3 + b.y) / 4 }),
    };
  });
}

/** Dočasné kóty nástroje (rozpracovaný obrys) a výběru v px stránky. */
function tempsOf(s: Session, page: (p: Px) => Px) {
  const o = s.tool.overlay();
  return [...(o.tempDims ?? []), ...tempDimViews(s, o.previewModel ?? s.model)].map((t) => ({
    key: t.key,
    value: t.temp.value,
    text: page(centre(t.textRect)),
    pin: t.pin && page(t.pin),
    lenEnd: t.lenEnd && page(t.lenEnd),
    line: page({ x: (t.a.x * 3 + t.b.x) / 4, y: (t.a.y * 3 + t.b.y) / 4 }),
  }));
}

/** Vybrané prvky po druzích. */
function selectionOf(s: Session) {
  return {
    walls: [...s.selection.walls],
    dims: [...s.selection.dims],
    openings: [...s.selection.openings],
    slabs: [...s.selection.slabs],
    roofs: [...s.selection.roofs],
    beams: [...s.selection.beams],
    stairs: [...s.selection.stairs],
    railings: [...s.selection.railings],
    slabOpenings: [...s.selection.slabOpenings],
    rooms: [...s.selection.rooms],
    face: s.selection.face,
    kinds: s.selection.byKind(),
  };
}

export function installTestHook(s: Session) {
  if (typeof window === 'undefined') return;
  const page = (p: Px): Px => {
    const r = document.querySelector('[data-testid="drawing-canvas"]')?.getBoundingClientRect();
    return { x: p.x + (r?.left ?? 0), y: p.y + (r?.top ?? 0) };
  };
  window.__bim = {
    opened: () => opened.has(s),
    crashPart: requestCrash,
    model: () => s.model,
    toPage: (x, y) => page(s.viewport.toScreen({ x, y })),
    overlay: () => s.tool.overlay(),
    temps: () => tempsOf(s, page),
    perms: () => permsOf(s, page),
    grips: () => gripViews(s).map((g) => ({ end: g.end, at: page(g.at) })),
    slabGrips: () => slabGripViews(s).map((g) => ({ kind: g.kind, index: g.index, at: page(g.at) })),
    pickBeams: (ids) => (s.selection.only('beamIds', ids), s.changed()),
    pickOpenings: (ids) => (s.selection.only('openingIds', ids), s.changed()),
    pickCabinets: (ids) => s.selection.only('cabinetIds', ids),
    pickWorktops: (ids) => s.selection.only('worktopIds', ids),
    flips: () => windowFlipGrips(s).map((g) => ({ what: g.what, at: page(g.at) })),
    joinMarkers: () =>
      joinMarkers(s).map((m) => ({ wallId: m.wallId, end: m.end, style: m.style, at: page(m.at) })),
    lenEnd: () => s.lenEnd,
    scale: () => s.viewport.s,
    query(name, params) {
      const r = s.editor.query(name, params);
      if (!r.ok) throw new Error(r.error.message);
      return r.data;
    },
    run(name, params) {
      const r = s.run(name, params);
      if (!r.ok) throw new Error(r.error.message);
      return r.created;
    },
    selection: () => selectionOf(s),
    tool: () => s.tool.id,
    storeyId: () => s.storeyId,
    viewId: () => s.viewId,
    activeWindow: () => s.active,
    typeId: (name) => Object.values(s.model.wallTypes).find((t) => t.name === name)?.id ?? '',
    setView(scale, ox, oy) {
      s.viewport.s = scale;
      s.viewport.ox = ox;
      s.viewport.oy = oy;
      s.changed();
    },
  };
}
