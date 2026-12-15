// Vytvořit blok z výběru (ED2, příklad 4; AutoCAD BLOCK): info box vybrané 2D kresby › Vytvořit blok zapne
// nástroj, klik (přichytávání půdorysu, Alt volně) určí bod vložení a příkaz block.fromSelection z kresby
// udělá symbol v Knihovně 2D. Kresba v půdorysu zůstane (vložení bloku až s ED6). Esc / pravé = konec.
import type { SnapResult, Vec2 } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openEditor2D } from '../../session/editor2d.ts';
import type { Overlay, PointerInfo, Tool } from '../types.ts';
import { snapLabel } from './wall-chain.ts';

export class BlockFromSelectionTool implements Tool {
  readonly id = 'blockFromSelection';
  private point: Vec2 | null = null;
  private snapRes: SnapResult | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return this.s.selection.drafts.length
      ? `Klikni bod vložení nového symbolu (${this.s.selection.drafts.length} položek kresby); přichytí se ` +
          'na konce a středy, Alt volně. Esc konec.'
      : 'Vyber 2D kresbu (čáry, šrafy, texty), pak Vytvořit blok. Esc konec.';
  }

  move(p: PointerInfo) {
    this.snapRes = this.s.snap(p.world, { alt: p.alt });
    this.point = p.alt ? p.world : this.snapRes.point;
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return this.s.setTool('select');
    this.move(p);
    const ids = this.s.selection.drafts;
    if (!ids.length || !this.point) return;
    const r = this.s.run('block.fromSelection', { draftIds: ids, base: this.point });
    this.s.setTool('select');
    const id = r.ok ? r.created[0] : undefined;
    const b = id ? this.s.model.blocks?.[id] : undefined;
    if (b)
      this.s.toast(`Symbol „${b.name}“ je v Knihovně 2D; kresba v půdorysu zůstala.`, 'ok', {
        label: 'Otevřít v Editoru 2D',
        run: () => openEditor2D(this.s, b.id),
      });
  }

  up() {}

  key(): boolean {
    return false;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    const r = this.snapRes;
    const at = this.point;
    return {
      snap: r?.snap && at ? { point: at, label: snapLabel(r) } : null,
      guides: r?.guides ?? [],
      markers: at ? [at] : [],
    };
  }

  tracker() {
    return null;
  }
}
