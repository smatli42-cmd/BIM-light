// Nástroj Elektro, metoda Vložit (návrh elektro K2, 3.3; E2a). Místo vložení
// počítá jádro (electro.placeAt – stejný výsledek pro myš i AI): typ na stěnu na bližší líc do 300 mm,
// mezerník přehodí stranu; typ na strop k bodu, u středu místnosti se přichytí, Shift = volný bod.
// Klik vloží (electro.create), nástroj zůstane zapnutý (řetězové vkládání), Esc ukončí.
import {
  electroPlaceAt,
  formatLength,
  withElectroType,
  type ElectroPlacement,
  type Model,
} from '@bim-light/core';
import { electroDefaults, electroTypeFor } from '../../session/electro-defaults.ts';
import type { Session } from '../../session/session.ts';
import { newElementTempViews } from '../element-temp.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

const SNAP_LABEL = { face: 'líc stěny', roomCenter: 'střed místnosti', free: '' } as const;

export class ElectroTool implements Tool {
  readonly id = 'electro';
  private at: PointerInfo | null = null;
  private flip = false;

  constructor(private readonly s: Session) {}

  hint(): string {
    const t = this.type();
    if (!t) return 'Projekt nemá žádný typ elektro.';
    return t.mount === 'wall'
      ? `${t.name}: klikni k líci stěny, mezerník přehodí stranu. Esc ukončí.`
      : `${t.name}: klikni do místnosti – u středu se přichytí, Shift = volný bod. Esc ukončí.`;
  }

  private type() {
    const id = electroTypeFor(this.s);
    return id ? withElectroType(this.s.model, id).electroTypes[id] : undefined;
  }

  private place(p: PointerInfo): ElectroPlacement | null {
    const typeId = electroTypeFor(this.s);
    if (!typeId) return null;
    return electroPlaceAt(this.s.model, this.s.storeyId, typeId, p.world, {
      flip: this.flip,
      free: p.shift,
      height: electroDefaults(this.s).height ?? undefined,
    });
  }

  private params(pl: ElectroPlacement & { ok: true }) {
    const d = electroDefaults(this.s);
    return {
      typeId: electroTypeFor(this.s),
      ...pl.params,
      ...(d.height !== null ? { height: d.height } : {}),
      ...(d.mark ? { mark: d.mark } : {}),
      status: this.s.options.newStatus,
    };
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    const pl = this.place(p);
    if (!pl) return;
    if (!pl.ok) this.s.toast(pl.hint, 'bad');
    else this.s.run('electro.create', this.params(pl));
  }

  move(p: PointerInfo) {
    this.at = p;
  }

  up() {}

  key(k: KeyInfo): boolean {
    if (k.key !== ' ') return false;
    this.flip = !this.flip;
    return true;
  }

  escape(): boolean {
    return false;
  }

  /** Místo a náhled pro poslední polohu myši; spočítá se jednou na pohyb (overlay i tracker ho sdílí). */
  private memo: readonly unknown[] = [];
  private memoValue: { pl: ElectroPlacement; model: Model | null } | null = null;

  private preview(): { pl: ElectroPlacement; model: Model | null } | null {
    const at = this.at;
    if (!at) return null;
    // I hodnoty z panelu: výška napsaná při stojící myši se v náhledu ukáže hned.
    const d = electroDefaults(this.s);
    const own = [electroTypeFor(this.s), d.height, d.mark, this.s.options.newStatus];
    const key = [at, this.flip, this.s.model, ...own];
    if (key.length === this.memo.length && key.every((x, i) => x === this.memo[i])) return this.memoValue;
    const pl = this.place(at);
    this.memo = key;
    this.memoValue = pl && {
      pl,
      model: pl.ok ? this.s.editor.preview('electro.create', this.params(pl)) : null,
    };
    return this.memoValue;
  }

  overlay(): Overlay {
    const pv = this.preview();
    if (!pv?.pl.ok) return {};
    const label = SNAP_LABEL[pv.pl.snap];
    return {
      previewModel: pv.model,
      tempDims: newElementTempViews(this.s, pv.model),
      markers: [pv.pl.point],
      snap: label ? { point: pv.pl.point, label } : null,
    };
  }

  tracker(): readonly TrackerField[] | null {
    const pv = this.preview();
    if (!pv) return null;
    if (!pv.pl.ok) return [{ label: 'Elektro', value: pv.pl.hint, active: false }];
    const p = pv.pl.params;
    if ('offset' in p)
      return [
        { label: 'Poloha po stěně', value: formatLength(p.offset), active: false },
        { label: 'Strana', value: p.side === 'ref' ? 'referenční líc' : 'protilehlý líc', active: false },
      ];
    return [{ label: 'Bod', value: `${Math.round(p.point.x)}; ${Math.round(p.point.y)}`, active: false }];
  }
}
