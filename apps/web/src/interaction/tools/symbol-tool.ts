// Nástroj Značka (návrh Značky 2D, Z1): vloží značku 2D do půdorysu aktivního
// podlaží. Klik = bod vložení, druhý klik = natočení (Archicad Objekt / Revit Detail Component), obojí se přichytává
// jako při kreslení; Tab vybere další symbol. Kreslí jen příkaz symbol.place – stejný, jaký má AI.
import { symbolBounds, type Block2D, type SymbolInstance, type Vec2 } from '@bim-light/core';
import { libraryUi, rememberSymbol, setLibraryUi } from '../../session/library-state.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { snapLabel } from './wall-chain.ts';

const DEG = 180 / Math.PI;

export class SymbolTool implements Tool {
  readonly id = 'symbol';
  private at: Vec2 | null = null;
  private base: Vec2 | null = null;
  private pick = 0;
  private label: string | null = null;
  private guides: Overlay['guides'] = [];

  constructor(private readonly s: Session) {}

  private blocks(): Block2D[] {
    return Object.values(this.s.model.blocks)
      .filter((b) => b.purpose === 'symbol')
      .sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  }

  /** Zvolená značka z okna Knihovna (Z2), jinak první podle názvu; Tab = další. */
  private block(): Block2D | null {
    const chosen = libraryUi(this.s).chosen;
    const b = chosen ? this.s.model.blocks[chosen] : undefined;
    if (b?.purpose === 'symbol') return b;
    const all = this.blocks();
    return all.length ? (all[this.pick % all.length] ?? null) : null;
  }

  hint(): string {
    const b = this.block();
    if (!b) return 'Projekt nemá žádný symbol – nakresli ho v Editoru 2D (Blok ze 2D kresby, účel Značka).';
    return `Značka „${b.name}“: klik = bod vložení, druhý klik = natočení, Enter = bez natočení, Tab = další symbol, Esc ukončí.`;
  }

  /** Bod pod myší s přichycením (Alt vypne); u natočení i kroky 15° od bodu vložení a Shift kolmo. */
  private snapped(p: PointerInfo): Vec2 {
    const from = this.base;
    const r = this.s.snap(p.world, {
      alt: p.alt,
      ...(from && { from, orthoOnly: p.shift, guidePoints: [from], angleStep: 15 }),
    });
    this.label = r.snap ? snapLabel(r) : null;
    this.guides = r.guides;
    return r.point;
  }

  private angle(p: Vec2): number {
    if (!this.base) return 0;
    return Math.round(Math.atan2(p.y - this.base.y, p.x - this.base.x) * DEG * 100) / 100;
  }

  private place(angleDeg: number) {
    const b = this.block();
    if (!b || !this.base) return;
    const ui = libraryUi(this.s);
    const layer = ui.symLayer && this.s.model.display.layers[ui.symLayer] ? ui.symLayer : null;
    const r = this.s.run('symbol.place', {
      storeyId: this.s.storeyId,
      blockId: b.id,
      at: this.base,
      angleDeg,
      ...(ui.symScale !== 1 && { scale: ui.symScale }),
      ...(layer && { annotationLayerId: layer }),
    });
    this.base = null;
    if (r.ok) rememberSymbol(this.s, b.id);
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    // Klik ve výkresu ruší nepuštěné tažení z okna Knihovna (puštěné mimo plátno).
    if (libraryUi(this.s).drop) setLibraryUi(this.s, { drop: false });
    if (!this.block()) return this.s.toast('Projekt nemá žádný symbol', 'bad');
    // Natočení zadané v info boxu: jeden klik vloží (bez druhého kliku na úhel).
    const fixed = libraryUi(this.s).symAngle;
    this.at = this.snapped(p);
    if (!this.base) this.base = this.at;
    else return this.place(this.angle(this.at));
    if (fixed) this.place(fixed);
  }

  move(p: PointerInfo) {
    this.at = this.snapped(p);
  }

  /** Puštění značky přetažené z okna Knihovna (Z2): vloží ji bez natočení. */
  up(p: PointerInfo) {
    if (!libraryUi(this.s).drop) return;
    setLibraryUi(this.s, { drop: false });
    this.base = this.snapped(p);
    this.place(libraryUi(this.s).symAngle);
  }

  key(k: KeyInfo): boolean {
    if (k.key === 'Tab') {
      const all = this.blocks();
      const i = all.findIndex((b) => b.id === this.block()?.id);
      this.pick = i + 1;
      const next = all.length ? all[this.pick % all.length] : undefined;
      if (next) setLibraryUi(this.s, { chosen: next.id });
      return true;
    }
    if (k.key === 'Enter' && this.base) {
      this.place(libraryUi(this.s).symAngle);
      return true;
    }
    return false;
  }

  drawing = () => !!this.base;

  escape(): boolean {
    if (!this.base) return false;
    this.base = null;
    return true;
  }

  overlay(): Overlay {
    const b = this.block();
    const at = this.base ?? this.at;
    if (!b || !at) return {};
    const angleDeg = this.base && this.at ? this.angle(this.at) : libraryUi(this.s).symAngle;
    const ghost = [...this.ghost(b, at, angleDeg)];
    const snap = this.label && this.at ? { point: this.at, label: this.label } : null;
    const out: Overlay = { ghosts: ghost, snap, guides: this.guides ?? [] };
    return this.base && this.at ? { ...out, lines: [[this.base, this.at]] } : out;
  }

  /** Obrys náhledu = obdélník kolem kresby symbolu (levné: jen kresba jednoho bloku). */
  private ghost(b: Block2D, at: Vec2, angleDeg: number): Vec2[][] {
    const probe: SymbolInstance = {
      id: 'nahled',
      blockId: b.id,
      owner: { kind: 'storey', storeyId: this.s.storeyId },
      at,
      angleDeg,
      mirrorH: false,
      mirrorV: false,
      scale: libraryUi(this.s).symScale,
      annotationLayerId: '',
    };
    const box = symbolBounds(this.s.model, probe, this.s.model.views[this.s.viewId]?.scale ?? 100);
    if (!box) return [];
    const { min, max } = box;
    return [[min, { x: max.x, y: min.y }, max, { x: min.x, y: max.y }, min]];
  }

  tracker(): readonly TrackerField[] | null {
    const b = this.block();
    if (!b || !this.at) return null;
    const out: TrackerField[] = [{ label: 'Značka', value: b.name, active: !this.base }];
    if (this.base) out.push({ label: 'Úhel', value: `${this.angle(this.at)}°`, active: true });
    return out;
  }
}
