// Základ příkazů, které se zadávají body (pravidla-interakce: Příkazy nad výběrem): základní bod
// se přichytává, vzdálenost / úhel lze napsat a potvrdit Enterem, Esc ruší krok.
import {
  add,
  allWallGeometry,
  len,
  mul,
  norm,
  openingOutline,
  parseNumber,
  sub,
  type Id,
  type SelectionIds,
  type SnapOptions,
  type SnapResult,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { type TypedField } from '../../../session/typed-check.ts';
import { clearTyped, editTyped } from '../../../session/ui-state.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, ToolId, TrackerField } from '../../types.ts';
import { snapLabel } from '../wall-chain.ts';
import { moveSelectionParams } from '../../../session/move-selection.ts';
import { rotateCenter } from './rotate-center.ts';
import { planSpace, type CommandSpace } from './space.ts';

export abstract class PointCommand implements Tool {
  abstract readonly id: ToolId;
  protected points: Vec2[] = [];
  /** Model při posledním bodu; změnil-li se (hotová kopie), Zpět vrací tu změnu. */
  private base: object | null = null;
  protected cur: Vec2 | null = null;
  protected snapRes: SnapResult | null = null;
  protected last: PointerInfo | null = null;
  /** Vybrané stěny v okamžiku spuštění příkazu. */
  protected readonly ids: Id[];
  /** Vybrané otvory (přesun, kopie a zrcadlení otvorů, plán stěn Z4); jen když není vybraná stěna. */
  protected readonly openingIds: Id[];
  /** Celý výběr pro společnou službu přesunu a kopie (všechny druhy prvků). */
  protected readonly sel: SelectionIds;
  /** Pomocná čára s polárním sledováním po 15° a úchyty výběru (přesun, kopie, pole). */
  protected polar = false;

  /** Prvním bodem je střed otáčení: přichytí se ke středu výběru a k bodům vybraných prvků (Otočit, Pole). */
  protected rotating(): boolean {
    return false;
  }

  /** Body přichycení k výběru jako u středu otáčení (střed výběru, středy prvků, úchyty, středy hran): Otočit
   *  a radiální Pole jen pro střed, Posun a Kopie pro bod odkud i kam (připomínka uživatele 2026-12-13). */
  protected snapsToSelection(): boolean {
    return this.rotating() && !this.points.length;
  }

  /** Vlastní body přichycení příkazu (Vložit: místo originálu na jiném podlaží). */
  protected ownPoints(): NonNullable<SnapOptions['points']> {
    return [];
  }

  /** Body přichycení k výběru, když je krok chce (jinak nic). */
  private centerSnap() {
    return this.space.plan && this.snapsToSelection() ? rotateCenter(this.s.model, this.sel) : null;
  }

  constructor(
    protected readonly s: Session,
    /** Rovina zadání: půdorys, nebo okno řezu (space.ts). */
    protected readonly space: CommandSpace = planSpace(s),
  ) {
    this.ids = [...s.selection.walls];
    this.openingIds = this.ids.length ? [] : [...s.selection.openings];
    this.sel = moveSelectionParams(s.selection);
  }

  /** Výchozí bod pomocné čáry (poslední zadaný bod). */
  protected from(): Vec2 | null {
    return this.points.at(-1) ?? null;
  }

  /** Nápověda pro každý krok. */
  protected abstract readonly steps: readonly string[];
  /** Zpracuje zadaný bod kroku. */
  protected abstract click(p: Vec2, info: PointerInfo): void;
  protected abstract preview(): Overlay;
  /** Popis napsaného čísla (vzdálenost, úhel…) pro tracker; null = číslo se nepíše. */
  protected typedLabel(): string | null {
    return null;
  }

  hint(): string {
    return this.steps[Math.min(this.points.length, this.steps.length - 1)] ?? '';
  }

  /** Napsaná vzdálenost (nebo null). */
  protected typedNumber(field: 'len' | 'ang' = 'len'): number | null {
    const t = this.s.typed[field];
    const v = parseNumber(t);
    return t !== '' && Number.isFinite(v) ? v : null;
  }

  move(p: PointerInfo) {
    this.last = p;
    const from = this.from();
    const polar: Partial<SnapOptions> = this.polar ? this.space.polar(this.sel) : {};
    const center = this.centerSnap();
    const points = [...this.ownPoints(), ...(center?.points ?? []), ...(polar.points ?? [])];
    // Základní i cílový bod se přichytávají i k vybraným prvkům (originálu) – AutoCAD, Revit; vyloučení
    // vybraných stěn bránilo přichytit kopii příčky k příčce samé (hlášení uživatele 2026-11-29).
    this.snapRes = this.space.snap(p.world, {
      from,
      alt: p.alt,
      orthoOnly: p.shift,
      ...polar,
      ...(points.length && { points }),
    });
    this.cur = this.typedPoint(this.snapRes.point, from);
  }

  /** Bod podle napsané vzdálenosti a úhlu (°, od vodorovné proti směru hodin); jinak bod myši. */
  private typedPoint(point: Vec2, from: Vec2 | null): Vec2 {
    const d = this.typedNumber();
    const a = this.typedNumber('ang');
    if (!from || (d === null && a === null) || this.typedLabel() !== 'Vzdálenost') return point;
    const v = sub(point, from);
    const dir =
      a !== null
        ? { x: Math.cos((a * Math.PI) / 180), y: Math.sin((a * Math.PI) / 180) }
        : len(v) > 1e-6
          ? norm(v)
          : { x: 1, y: 0 };
    return add(from, mul(dir, d ?? len(v)));
  }

  down(p: PointerInfo) {
    if (p.button === 2) {
      if (!this.escape()) this.s.setTool('select');
      return;
    }
    if (p.button !== 0) return;
    this.move(p);
    if (this.cur) this.click(this.cur, p);
  }

  up() {}

  /** Vzdálenost i úhel smí být záporné (proti směru k myši). */
  typedFields(): readonly TypedField[] | null {
    const name = this.typedLabel();
    if (name === null) return null;
    return [
      { name, rule: 'any' },
      { name: 'Úhel', rule: 'any' },
    ];
  }

  key(k: KeyInfo): boolean {
    if (k.key === 'Enter' && this.cur && this.last) {
      this.click(this.cur, this.last);
      return true;
    }
    // Backspace mimo psaní ubere poslední bod (standard-rucni-kresleni 2.12).
    if (k.key === 'Backspace' && this.points.length && this.s.typed[this.s.typed.field] === '') {
      this.points.pop();
      if (this.last) this.move(this.last);
      return true;
    }
    const tab = this.id === 'rect' || (this.polar && this.typedLabel() === 'Vzdálenost');
    if (this.typedLabel() !== null && editTyped(this.s.typed, k.key, tab)) {
      if (this.last) this.move(this.last);
      return true;
    }
    return false;
  }

  drawing(): boolean {
    return this.points.length > 0 && this.base === this.s.model;
  }

  escape(): boolean {
    if (!this.points.length) return false;
    this.points = [];
    clearTyped(this.s.typed);
    return true;
  }

  protected next(p: Vec2) {
    this.points.push(p);
    this.base = this.s.model;
    clearTyped(this.s.typed);
  }

  overlay(): Overlay {
    const r = this.snapRes;
    const snap = r?.snap && this.cur ? { point: this.cur, label: snapLabel(r) } : null;
    const pre = this.preview();
    // Střed výběru zvýrazněný, dokud se k výběru přichytává.
    const center = this.centerSnap()?.center;
    return {
      ...pre,
      snap,
      guides: [...(r?.guides ?? []), ...(pre.guides ?? [])],
      markers: [...this.points, ...(pre.markers ?? []), ...(center ? [center] : [])],
    };
  }

  tracker(): TrackerField[] | null {
    const label = this.typedLabel();
    if (!label || !this.points.length) return null;
    const t = this.s.typed;
    if (!(this.polar && label === 'Vzdálenost'))
      return [{ label, value: t.len !== '' ? `${t.len}▏` : this.liveValue(), active: true }];
    // Přesun a kopie: vzdálenost i úhel pomocné čáry, Tab přepíná pole (pravidla-interakce: přesun a kopie 2).
    const a = this.from();
    const ang =
      a && this.cur ? Math.round((Math.atan2(this.cur.y - a.y, this.cur.x - a.x) * 1800) / Math.PI) / 10 : 0;
    return [
      { label, value: t.len !== '' ? `${t.len}▏` : this.liveValue(), active: t.field === 'len' },
      {
        label: 'Úhel',
        value: t.ang !== '' ? `${t.ang}▏` : `${String(ang).replace('.', ',')}°`,
        active: t.field === 'ang',
      },
    ];
  }

  protected liveValue(): string {
    const a = this.from();
    return a && this.cur ? String(Math.round(len(sub(this.cur, a)))) : '';
  }

  /** Obrysy vybraných stěn po transformaci bodů (náhled). */
  protected ghosts(fn: (p: Vec2) => Vec2): Vec2[][] {
    const geoms = allWallGeometry(this.s.model, this.s.storeyId);
    const ops = this.openingIds.flatMap((id) => {
      const o = this.s.model.openings[id];
      return o ? [openingOutline(this.s.model, o).map(fn)] : [];
    });
    return [...this.ids.flatMap((id) => (geoms.get(id)?.outlines ?? []).map((l) => l.map(fn))), ...ops];
  }
}
