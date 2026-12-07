// Posunout počátek spárořezu dlažby v půdorysu (krok B připomínek 2026-12-07; ArchiTiles „počátek kladení“):
// info box místnosti › Spárořez › Posunout počátek zapne nástroj, klik (s přichytáváním půdorysu: rohy,
// středy a osy stěn, otvory; Alt volně) dá počátek do bodu příkazem covering.setOrigin s `at` a nástroj se
// vrátí k výběru. Esc nebo pravé tlačítko = konec beze změny.
import type { SnapResult, Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import type { Overlay, PointerInfo, Tool } from '../types.ts';
import { floorOrigin } from './select/tile-origin-mode.ts';
import { snapLabel } from './wall-chain.ts';

export class TileOriginTool implements Tool {
  readonly id = 'tileOrigin';
  private point: Vec2 | null = null;
  private snapRes: SnapResult | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return floorOrigin(this.s)
      ? 'Klikni, kde má začínat spárořez dlažby (roh nebo střed dlaždice podle zarovnání typu); přichytí se ' +
          'na roh, střed stěny, osu otvoru, Alt volně. Esc konec.'
      : 'Vyber místnost s dlažbou (formát dlaždic), pak Posunout počátek. Esc konec.';
  }

  move(p: PointerInfo) {
    this.snapRes = this.s.snap(p.world, { alt: p.alt });
    this.point = p.alt ? p.world : this.snapRes.point;
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return this.s.setTool('select');
    this.move(p);
    const o = floorOrigin(this.s);
    if (!o || !this.point) return;
    this.s.run('covering.setOrigin', { roomId: o.roomId, place: 'floor', at: this.point });
    this.s.setTool('select');
  }

  up() {}

  key(): boolean {
    return false;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    const o = floorOrigin(this.s);
    const r = this.snapRes;
    const at = this.point;
    return {
      snap: r?.snap && at ? { point: at, label: snapLabel(r) } : null,
      guides: r?.guides ?? [],
      markers: at ? [at] : [],
      selected: o ? [o.roomId] : [],
      ...(o &&
        at && {
          previewModel: this.s.editor.preview('covering.setOrigin', { roomId: o.roomId, place: 'floor', at }),
        }),
    };
  }

  tracker() {
    return null;
  }
}
