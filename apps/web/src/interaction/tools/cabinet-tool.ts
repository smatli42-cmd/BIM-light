// Nástroj Skříň (návrh nábytku N1, za přepínačem ?flags=nabytek): kurzor ukazuje obrys skříně z výchozích
// rozměrů; u stěny se skříň natočí zády k líci (Revit / Archicad), jinak leží volně levým předním rohem v bodě.
// Klik vloží skříň příkazem cabinet.create (pomůcka korpus).
import { boxOutline, placeCabinetAt, type Vec2 } from '@bim-light/core';
import { cabinetDefaults } from '../../session/cabinet-defaults.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

export class CabinetTool implements Tool {
  readonly id = 'cabinet';
  private at: Vec2 | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return 'Klikni k zdi: skříň se postaví zády ke stěně (bod = střed šířky). Klik dál od zdi = levý přední roh. Rozměry v info boxu. Esc ukončí.';
  }

  private place(at: Vec2) {
    const d = cabinetDefaults(this.s);
    return placeCabinetAt(this.s.model, this.s.storeyId, at, d.width, d.depth);
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const d = cabinetDefaults(this.s);
    const pl = this.place(p.world);
    const where = pl.wallId
      ? { wallId: pl.wallId, point: p.world }
      : { storeyId: this.s.storeyId, point: p.world, angle: 0 };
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
  }

  up() {}

  key(_k: KeyInfo): boolean {
    return false;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    if (!this.at) return {};
    const d = cabinetDefaults(this.s);
    const pl = this.place(this.at);
    const a = (pl.angle * Math.PI) / 180;
    const ex = { x: Math.cos(a), y: Math.sin(a) };
    const frame = { origin: pl.position, ex, ey: { x: -ex.y, y: ex.x }, z0: 0 };
    return { ghosts: [boxOutline(frame, { x: 0, y: 0, z: 0, dx: d.width, dy: d.depth, dz: d.height })] };
  }

  tracker(): readonly TrackerField[] | null {
    const d = cabinetDefaults(this.s);
    return [{ label: 'Skříň', value: `${d.width} × ${d.height} × ${d.depth}`, active: true }];
  }
}
