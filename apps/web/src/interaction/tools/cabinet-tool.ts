// Nástroj Skříň (návrh nábytku N1): kurzor ukazuje obrys skříně z výchozích
// rozměrů; u stěny se skříň natočí zády k líci (Revit / Archicad), jinak leží volně levým předním rohem v bodě.
// Klik vloží skříň příkazem cabinet.create (pomůcka korpus). Skříň se přichytí bokem k jiné skříni a k líci
// stěny (připomínka uživatele 2026-12-11; Alt vypne). Vybraná skříň z vlastní knihovny (Moje skříně, SK 3) se
// vloží stejně příkazem cabinetLibrary.place – obrys a přichycení podle jejích rozměrů.
import { boxOutline, placeCabinetAt, snapShift, summarizeCabinetEntry, type Vec2 } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { cabinetLibraryState, entryParam } from '../../session/cabinet-library.ts';
import { cabinetDefaults } from '../../session/cabinet-defaults.ts';
import type { Session } from '../../session/session.ts';
import { edgesFor, SNAP_PX } from './select/cabinet-ops.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

export class CabinetTool implements Tool {
  readonly id = 'cabinet';
  private at: Vec2 | null = null;
  private alt = false;
  /** Natočení volně stojící skříně (mezerník po 90°, Revit); u stěny určí natočení stěna. */
  private turn = 0;

  constructor(private readonly s: Session) {}

  hint(): string {
    return 'Klikni k zdi: skříň se postaví zády ke stěně (bod = střed šířky). Klik dál od zdi = levý přední roh. Mezerník otočí volnou skříň o 90°. Rozměry v info boxu. Esc ukončí.';
  }

  /** Vybraná položka knihovny (id a rozměry); null = nová skříň z rozměrů nástroje. */
  private fromLibrary() {
    const id = flag('knihovna-skrini') ? cabinetDefaults(this.s).library : null;
    const e = id ? cabinetLibraryState().entries.get(id) : undefined;
    return e ? { id: e.id, name: e.name, ...summarizeCabinetEntry(e).size } : null;
  }

  /** Rozměry skříně, která se vloží. */
  private size() {
    return this.fromLibrary() ?? cabinetDefaults(this.s);
  }

  /** Bod kliku posunutý přichycením a poloha skříně v něm. */
  private place(at: Vec2) {
    const d = this.size();
    const pl = turned(placeCabinetAt(this.s.model, this.s.storeyId, at, d.width, d.depth), this.turn);
    if (this.alt) return { ...pl, point: at };
    const box = { x: 0, y: 0, z: 0, dx: d.width, dy: d.depth, dz: d.height };
    const v = snapShift(frameOf(pl), box, edgesFor(this.s, []), this.s.viewport.px(SNAP_PX));
    // U stěny jen posun podél stěny (osa x skříně) – kolmo ji ke stěně postaví příkaz sám.
    const f = frameOf(pl);
    const along = pl.wallId ? f.ex.x * v.x + f.ex.y * v.y : null;
    const shift = along === null ? v : { x: f.ex.x * along, y: f.ex.y * along };
    const point = { x: at.x + shift.x, y: at.y + shift.y };
    return { ...pl, position: { x: pl.position.x + shift.x, y: pl.position.y + shift.y }, point };
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const d = cabinetDefaults(this.s);
    this.alt = p.alt;
    const pl = this.place(p.world);
    const where = pl.wallId
      ? { wallId: pl.wallId, point: pl.point }
      : { storeyId: this.s.storeyId, point: pl.point, angle: this.turn };
    const lib = this.fromLibrary();
    if (lib) {
      const entry = entryParam(lib.id);
      if (entry) this.s.run('cabinetLibrary.place', { entry, ...where, status: this.s.options.newStatus });
      return;
    }
    const { mark, library: _l, ...corpus } = d;
    this.s.run('cabinet.create', {
      ...where,
      ...corpus,
      ...(mark && { mark }),
      status: this.s.options.newStatus,
    });
  }

  move(p: PointerInfo) {
    this.at = p.world;
    this.alt = p.alt;
  }

  up() {}

  key(k: KeyInfo): boolean {
    if (k.key !== ' ') return false;
    this.turn = (this.turn + 90) % 360;
    this.s.changed();
    return true;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    if (!this.at) return {};
    const d = this.size();
    const pl = this.place(this.at);
    return {
      ghosts: [boxOutline(frameOf(pl), { x: 0, y: 0, z: 0, dx: d.width, dy: d.depth, dz: d.height })],
    };
  }

  tracker(): readonly TrackerField[] | null {
    const lib = this.fromLibrary();
    const d = lib ?? cabinetDefaults(this.s);
    const value = `${lib ? `${lib.name}: ` : ''}${d.width} × ${d.height} × ${d.depth}`;
    return [{ label: 'Skříň', value, active: true }];
  }
}

/** Lokální soustava skříně z polohy a natočení. */
function frameOf(pl: { position: Vec2; angle: number }) {
  const a = (pl.angle * Math.PI) / 180;
  const ex = { x: Math.cos(a), y: Math.sin(a) };
  return { origin: pl.position, ex, ey: { x: -ex.y, y: ex.x }, z0: 0 };
}

/** Volně stojící skříň (bod = levý přední roh) natočená o `turn` kolem bodu; u stěny beze změny. */
const turned = <T extends { wallId: unknown; angle: number }>(pl: T, turn: number): T =>
  pl.wallId ? pl : { ...pl, angle: turn };
