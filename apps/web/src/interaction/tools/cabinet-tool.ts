// Nástroj Skříň (návrh nábytku N1): kurzor ukazuje obrys skříně z výchozích
// rozměrů; u stěny se skříň natočí zády k líci (Revit / Archicad), jinak leží volně levým předním rohem v bodě.
// Klik vloží skříň příkazem cabinet.create (pomůcka korpus). Skříň se přichytí bokem k jiné skříni a k líci
// stěny (připomínka uživatele 2026-12-11; Alt vypne).
import type { Vec2 } from '@bim-light/core';
import { cabinetDefaults } from '../../session/cabinet-defaults.ts';
import type { Session } from '../../session/session.ts';
import { ghostTempViews } from '../furniture-temp.ts';
import { pieceOutline, placePiece } from './place-piece.ts';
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

  private place(at: Vec2) {
    return placePiece(this.s, at, cabinetDefaults(this.s), this.turn, this.alt);
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const d = cabinetDefaults(this.s);
    this.alt = p.alt;
    const pl = this.place(p.world);
    const where = pl.wallId
      ? { wallId: pl.wallId, point: pl.point }
      : { storeyId: this.s.storeyId, point: pl.point, angle: this.turn };
    const { mark, ...corpus } = d;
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
    const d = cabinetDefaults(this.s);
    const pl = this.place(this.at);
    const outline = pieceOutline(pl, d);
    return {
      ghosts: [outline],
      tempDims: ghostTempViews(this.s, { outline, angle: pl.angle, height: d.height }),
    };
  }

  tracker(): readonly TrackerField[] | null {
    const d = cabinetDefaults(this.s);
    return [{ label: 'Skříň', value: `${d.width} × ${d.height} × ${d.depth}`, active: true }];
  }
}
