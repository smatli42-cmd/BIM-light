// Nástroj Předmět (volný nábytek P1): kurzor ukazuje obrys předmětu podle šablony a typu z info boxu, bod =
// střed zadní hrany (záda ke stěně, čelo do místnosti), natočení z info boxu. Klik vloží kus příkazem
// item.place (typ šablony se použije, nebo založí).
import { fullParams, itemFrame, itemToPlan, templateOf, type Item, type Vec2 } from '@bim-light/core';
import { itemDefaults } from '../../session/item-defaults.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

export class ItemTool implements Tool {
  readonly id = 'item';
  private at: Vec2 | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return 'Klikni: předmět se vloží zadní hranou do bodu (čelo k natočení z info boxu). Šablonu, typ a natočení vyber v info boxu, mezerník otočí o 90°. Esc ukončí.';
  }

  /** Šablona, parametry a typ podle info boxu. */
  private spec() {
    const d = itemDefaults(this.s);
    const type = d.typeId ? this.s.model.itemTypes[d.typeId] : undefined;
    const template = type?.source.template ?? d.template;
    const t = templateOf(template);
    const own = Object.values(this.s.model.itemTypes).find((x) => x.source.template === template);
    return { d, type, template, params: fullParams(t, (type ?? own)?.params ?? {}) };
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const { d, type, template } = this.spec();
    this.s.run('item.place', {
      ...(type ? { typeId: type.id } : { template }),
      storeyId: this.s.storeyId,
      point: p.world,
      rotation: d.rotation,
      status: this.s.options.newStatus,
    });
  }

  move(p: PointerInfo) {
    this.at = p.world;
  }

  up() {}

  /** Mezerník = natočení čela o 90° (Revit); hodnota je i v info boxu. */
  key(k: KeyInfo): boolean {
    if (k.key !== ' ') return false;
    const d = itemDefaults(this.s);
    d.rotation = (((d.rotation + 90) % 360) + 360) % 360;
    this.s.changed();
    return true;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    if (!this.at) return {};
    const { d, template, params } = this.spec();
    const shape = templateOf(template).build(params);
    const ghost = {
      point: this.at,
      rotation: d.rotation,
      mirrored: false,
      storeyId: this.s.storeyId,
      elevation: 0,
    } as Item;
    const f = itemFrame(this.s.model, ghost, shape.width);
    const at = (x: number, y: number) => itemToPlan(f, x, y);
    return { ghosts: [[at(0, 0), at(shape.width, 0), at(shape.width, shape.depth), at(0, shape.depth)]] };
  }

  tracker(): readonly TrackerField[] | null {
    const { template, params } = this.spec();
    const s = templateOf(template).build(params);
    return [
      { label: templateOf(template).name, value: `${s.width} × ${s.depth} × ${s.height}`, active: true },
    ];
  }
}
