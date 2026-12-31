// Kreslení 2D kresby (základ 22), společné pro půdorys i okno řezu: sbírá body s přichycením, u úsečkových
// kroků bere napsanou délku a úhel (Tab), řetězová čára a šrafa mnohoúhelníkem mají druh úseku (úsečka /
// tečný oblouk / oblouk bodem, klávesa M). Klik na první bod uzavře, Enter / dvojklik / pravé tlačítko
// dokončí, Backspace ubere bod, Esc zruší. Model mění jen příkaz draft.create (jako AI).
import {
  dist,
  labelCenter,
  linkedLabelText,
  trackerPoint,
  type DraftOwner,
  type DraftPath,
  type DraftShape,
  type Id,
  type LabelLink,
  type Vec2,
} from '@bim-light/core';
import { draftDefaults } from '../../../session/draft-defaults.ts';
import type { Session } from '../../../session/session.ts';
import { clearTyped, editTyped } from '../../../session/ui-state.ts';
import { LENGTH_ANGLE, refuseFields, WIDTH_DEPTH } from '../../../session/typed-check.ts';
import type { KeyInfo, TrackerField } from '../../types.ts';
import { endDirection, nextSegment, segmentPath, type Segment } from '../wall-segment.ts';
import { DRAFT_DONE, type DraftToolKind } from './draft-kinds.ts';
import { hatchShape, partialShape, pointsNeeded, shapeFromPoints } from './draft-shapes.ts';
import { boxFields, boxMethod, boxPoint, boxStep } from './draft-box.ts';
import { draftHint, draftTracker } from './draft-hint.ts';

export interface DraftSnap {
  readonly point: Vec2;
  /** Popisek přichycení; null = volný bod. */
  readonly label: string | null;
  readonly guides: readonly (readonly [Vec2, Vec2])[];
}

/** Kde se kreslí: půdorys podlaží, nebo okno řezu (přichytávání a vlastník kresby). */
export interface DraftHost {
  readonly s: Session;
  owner(): { storeyId: Id } | { sectionId: Id } | { sheetId: Id } | { titleBlockId: Id } | { blockId: Id };
  /** `guides` = už položené body (výchozí body pomocných čar vodorovně / svisle). */
  snap(
    raw: Vec2,
    from: Vec2 | null,
    prevDir: number | null,
    shift: boolean,
    alt: boolean,
    guides: readonly Vec2[],
  ): DraftSnap;
  px(n: number): number;
  /** Bod výkresu na obrazovce (pole pro text textu a popisky). */
  toScreen?(p: Vec2): Vec2;
  /** Předvyplněný text popisky podle hrotu (dílec skříně v řezu, STAV-interier 3). */
  labelText?(tip: Vec2): string | null;
  /** Popiska nábytku (I1c): hrot v kusu nábytku → vazba na kus (text živě z jeho údajů). */
  labelLink?(tip: Vec2): LabelLink | null;
  /** Místo draft.create (stěna z obrysu, STAV-steny-tvar): hotový tvar převezme hostitel;
   *  false = tvar nejde použít, rozkreslené zůstane. */
  commit?(shape: DraftShape): unknown;
  /** Délka v trackeru na desetiny mm (papír razítka a výkresu); chybí = celé mm. */
  readonly fine?: boolean;
}

export class DraftEngine {
  points: Vec2[] = [];
  private bulges: number[] = [];
  private dirs: (number | null)[] = [];
  seg: Segment = 'line';
  through: Vec2 | null = null;
  cur: Vec2 | null = null;
  snapRes: DraftSnap | null = null;
  /** Popiska nábytku: kus pod prvním klikem (hrotem). */
  private link: LabelLink | null = null;
  private last: { world: Vec2; shift: boolean; alt: boolean } | null = null;

  constructor(
    private readonly host: DraftHost,
    readonly kind: DraftToolKind,
  ) {}

  private get s() {
    return this.host.s;
  }
  get d() {
    return draftDefaults(this.s);
  }
  /** Řetěz bodů (řetězová čára, šrafa mnohoúhelníkem). */
  /** Popisek přichycení bodu pod kurzorem; null = volný bod nebo napsané číslo. */
  get label(): string | null {
    return this.snapRes?.label ?? null;
  }

  get chain(): boolean {
    return this.kind === 'polyline' || (this.kind === 'hatch' && this.d.hatch === 'polygon');
  }
  private get prevDir(): number | null {
    return this.dirs[this.dirs.length - 1] ?? null;
  }
  /** Krok, ve kterém se píše délka a úhel od posledního bodu. */
  private get lineStep(): boolean {
    if (!this.points.length) return false;
    if (this.chain) return this.seg === 'line';
    const c = this.kind === 'circle' && this.d.circle === 'center';
    const a = this.kind === 'arc' && this.d.arc === 'center' && this.points.length === 1;
    const side = boxMethod(this.kind, this.d) === 'rotated' && this.points.length === 1;
    return this.kind === 'line' || c || a || side;
  }
  /** Krok, ve kterém se píše šířka a hloubka obdélníku. */
  private get box() {
    return boxStep(this.kind, this.d, this.points.length);
  }

  move(world: Vec2, shift: boolean, alt: boolean) {
    this.last = { world, shift, alt };
    const from = this.points[this.points.length - 1] ?? null;
    // Pomocné čáry i z bodů řetězu a bodu oblouku (připomínka uživatele 2026-12-01: u tečného oblouku chyběly).
    const guides = [...this.points, ...(this.through ? [this.through] : [])];
    const r = this.host.snap(world, this.seg === 'line' ? from : null, this.prevDir, shift, alt, guides);
    this.snapRes = r;
    let p = r.point;
    let typed = false;
    const { box } = this;
    if (from && (box || this.lineStep)) {
      const t = this.s.typed;
      const tr = box
        ? boxPoint(box, this.points, p, t)
        : trackerPoint(from, p, this.prevDir, { length: t.len, angle: t.ang });
      p = tr.point;
      typed = tr.typed;
      if (typed) this.snapRes = { ...r, label: null, guides: [] };
    }
    const first = this.points[0];
    // Klik u prvního bodu uzavře (podle myši – úhlový krok ani pomocná čára bod neodtáhnou); napsané číslo má
    // přednost (standard ručního kreslení 2.4).
    const near = (q: Vec2) => dist(q, first as Vec2) < this.host.px(10);
    if (this.chain && first && this.points.length >= 2 && (near(p) || (!typed && near(world)))) p = first;
    this.cur = p;
  }

  private remove() {
    if (this.last) this.move(this.last.world, this.last.shift, this.last.alt);
  }

  /** Úsek řetězu z posledního bodu do `q` podle druhu úseku. */
  private chainSeg(q: Vec2) {
    const a = this.points[this.points.length - 1] as Vec2;
    return segmentPath(this.seg, a, q, this.prevDir, this.through);
  }

  down(world: Vec2, button: number, shift: boolean, alt: boolean) {
    if (button === 2) return void this.end();
    if (button !== 0 || this.refused()) return;
    this.move(world, shift, alt);
    const q = this.cur;
    if (!q) return;
    if (!this.chain) return this.addFixed(q);
    if (!this.points.length) {
      this.points = [q];
      clearTyped(this.s.typed);
      return;
    }
    if (this.seg === 'arc' && !this.through) return void (this.through = q);
    const first = this.points[0] as Vec2;
    if (this.points.length >= 2 && dist(q, first) < 0.5) return this.addSegment(q, true);
    this.addSegment(q, false);
  }

  private addFixed(q: Vec2) {
    // Dvojí klik na stejné místo rozkreslené nezahodí (stejně jako řetěz a stěna).
    const last = this.points[this.points.length - 1];
    if (last && this.kind !== 'label' && dist(last, q) < 1) return this.tooShort();
    this.points.push(q);
    if (this.kind === 'label' && this.points.length === 1) this.link = this.host.labelLink?.(q) ?? null;
    clearTyped(this.s.typed);
    if (this.points.length < pointsNeeded(this.kind, this.d)) return;
    const shape = shapeFromPoints(this.kind, this.d, this.points);
    if (!shape && this.kind !== 'label') return this.degenerate();
    this.points = [];
    if (shape?.kind === 'text' || shape?.kind === 'label') return this.askText(this.linked(shape), shape);
    if (shape) this.create(shape);
  }

  /** Napsaná délka pod 1 mm se neztratí mlčky (na papíře se píšou i desetiny); dvojí klik nic nehlásí. */
  private tooShort() {
    if (this.s.typed.len !== '') this.s.toast('Délka musí být aspoň 1 mm.', 'bad');
  }

  /** Poslední bod tvar nedává (nulová šířka, tři body v přímce): řekne proč a čeká na jiný. */
  private degenerate() {
    this.points.pop();
    const box = this.kind === 'rect' || this.kind === 'hatch';
    this.s.toast(
      box ? 'Obdélník je moc malý – klikni protější roh dál.' : 'Body leží v přímce – klikni bod mimo ni.',
      'bad',
    );
  }

  /** Popiska s hrotem v kusu nábytku = kolečko: klik uvnitř kusu na jeho střed, mimo kus tam, kam se kliklo. */
  private linked<T extends DraftShape>(shape: T): T {
    if (shape.kind !== 'label' || !this.link) return shape;
    const o = this.host.owner();
    const owner: DraftOwner | null =
      'storeyId' in o ? { kind: 'storey', ...o } : 'sectionId' in o ? { kind: 'section', ...o } : null;
    if (!owner) return shape;
    const elbow = labelCenter(this.s.model, this.link.elementId, owner, shape.elbow);
    return { ...shape, elbow, link: this.link };
  }

  /** Text a popiska: pole pro text u vloženého bodu, Enter vytvoří (prázdný text nic). */
  private askText<T extends Extract<DraftShape, { kind: 'text' | 'label' }>>(shape: T, clicked: T) {
    const at = shape.kind === 'text' ? shape.at : shape.elbow;
    const link = (shape.kind === 'label' && shape.link) || null;
    // Pole pro text je jednořádkové: řádky popisky oddělí „ / “.
    const linked = link ? (linkedLabelText(this.s.model, link)?.replace(/\n/g, ' / ') ?? null) : null;
    const initial = linked ?? (shape.kind === 'label' ? (this.host.labelText?.(shape.tip) ?? '') : '');
    this.s.valueEdit = {
      at: this.host.toScreen?.(at) ?? { x: 200, y: 200 },
      value: initial,
      text: true,
      commit: (text) => {
        // Výšku doplní jádro ze stylu pohledu (Texty a popisky; připomínka uživatele 2026-12-12).
        const t = text.trim();
        // Nepřepsaný text popisky nábytku zůstane navázaný na kus; přepsaný = obyčejná popiska, jak se kliklo.
        const keep = !!link && linked !== null && t === linked;
        const from = (keep ? shape : clicked) as Extract<DraftShape, { kind: 'label' }>;
        const { height: _preview, link: _link, ...rest } = from;
        if (t) this.create({ ...rest, text: t, ...(keep && { link }) } as DraftShape);
      },
    };
    this.s.changed();
  }

  private addSegment(q: Vec2, closing: boolean) {
    const path = this.chainSeg(q);
    if (dist(path.start, path.end) < 1) return this.tooShort();
    this.bulges.push(path.kind === 'arc' ? path.bulge : 0);
    this.dirs.push(endDirection(path));
    this.through = null;
    clearTyped(this.s.typed);
    if (closing) return this.end(true);
    this.points.push(q);
  }

  /** Tvar řetězu; null = na čáru nebo plochu zatím nestačí body. Šrafa se vždy uzavře. */
  private chainShape(close: boolean): DraftShape | null {
    const hatch = this.kind === 'hatch';
    const closed = close || hatch;
    const n = this.points.length;
    const bulges = closed && !close ? [...this.bulges, 0] : this.bulges;
    const path: DraftPath = { points: this.points, bulges: bulges.slice(0, closed ? n : n - 1), closed };
    const ok = closed ? n >= 3 || (n >= 2 && bulges.some((b) => b !== 0)) : n >= 2;
    if (!ok) return null;
    return hatch ? hatchShape(path, this.d) : { kind: 'polyline', path };
  }

  /** Ukončí řetěz (klik na první bod, pravé tlačítko): co jde, vytvoří, zbytek zruší. */
  private end(close = false) {
    const shape = this.chain && this.points.length ? this.chainShape(close) : null;
    if (shape) this.create(shape);
    this.reset();
  }

  /** Dokončí řetěz (Enter, dvojklik); když na tvar body nestačí, řekne to a rozkreslené nechá. */
  finish() {
    if (!this.chain || !this.points.length) return this.reset();
    const shape = this.chainShape(false);
    if (shape && this.create(shape)) return this.reset();
    if (!shape) this.s.toast(`${this.kind === 'hatch' ? 'Obrys' : 'Čára'} ještě nemá dost bodů.`, 'bad');
  }

  private reset() {
    this.points = [];
    this.bulges = [];
    this.dirs = [];
    this.through = null;
    this.seg = 'line';
    clearTyped(this.s.typed);
  }

  params(shape: DraftShape) {
    const d = this.d;
    // Aktuální hladina (ED2b); smazaná / neplatná = výchozí hladina jádra.
    const layer = d.layerId && this.s.model.display.layers[d.layerId] ? { annotationLayerId: d.layerId } : {};
    return { ...this.host.owner(), shape, pen: d.pen, lineType: d.lineType, color: d.color, ...layer };
  }

  /** false = nevzniklo nic (důvod řekla hláška). */
  private create(shape: DraftShape): boolean {
    if (this.host.commit) return this.host.commit(shape) !== false;
    const r = this.s.run('draft.create', this.params(shape));
    if (r.ok) this.s.toast(DRAFT_DONE[this.kind]);
    return r.ok;
  }

  /** Tvar náhledu: hotové body + bod pod kurzorem. */
  previewShape(): DraftShape | null {
    const q = this.cur;
    if (!q || !this.points.length) return null;
    if (!this.chain) {
      const shape = partialShape(this.kind, this.d, [...this.points, q]);
      return shape && this.linked(shape);
    }
    const path = this.chainSeg(q);
    const pts = [...this.points, q];
    const bulges = [...this.bulges, path.kind === 'arc' ? path.bulge : 0];
    if (pts.length < 2 || dist(path.start, path.end) < 1) return null;
    if (this.kind === 'polyline') return { kind: 'polyline', path: { points: pts, bulges, closed: false } };
    if (pts.length < 3) return { kind: 'line', a: pts[0] as Vec2, b: q };
    return hatchShape({ points: pts, bulges: [...bulges, 0], closed: true }, this.d);
  }

  setSegment(seg: Segment) {
    this.seg = seg === 'tangent' && this.prevDir === null ? 'line' : seg;
    this.through = null;
    this.remove();
    this.s.changed();
  }

  /** Plovoucí nabídka druhu úseku (řetěz po prvním kliku). */
  menu(): { at: Vec2; seg: Segment; tangentOk: boolean; dir: number | null } | null {
    const at = this.points[this.points.length - 1];
    const dir = this.prevDir;
    return this.chain && at ? { at, seg: this.seg, tangentOk: dir !== null, dir } : null;
  }

  /** Klik i Enter s neplatným číslem (51-2b): motor hlídá sám, výkres a pohled na stěnu nejdou přes `controller.ts`. */
  private refused(): boolean {
    return refuseFields(this.s, this.box ? WIDTH_DEPTH : this.lineStep ? LENGTH_ANGLE : []);
  }

  key(k: KeyInfo): boolean {
    if (!this.points.length) return false;
    const t = this.s.typed;
    if (this.chain && k.key.toLowerCase() === 'm' && !k.ctrl)
      return (this.setSegment(nextSegment(this.seg, this.prevDir !== null)), true);
    // Napsané číslo Enter potvrdí jako další bod, bez čísla řetěz dokončí (standard ručního kreslení 2.12).
    const typed = this.lineStep && (t.len !== '' || t.ang !== '');
    if (k.key === 'Enter' && this.refused()) return true;
    if (k.key === 'Enter' && this.chain && !typed) return (this.finish(), true);
    if (k.key === 'Enter' && this.cur) return (this.down(this.cur, 0, false, true), true);
    if (k.key === 'Backspace' && t[t.field] === '') return (this.back(), true);
    if ((this.lineStep || this.box) && editTyped(t, k.key, this.box !== 'rotated'))
      return (this.remove(), true);
    return false;
  }

  drawing(): boolean {
    return this.points.length > 0;
  }

  private back() {
    if (this.through) this.through = null;
    else if (this.points.length > 1) {
      this.points.pop();
      this.bulges.pop();
      this.dirs.pop();
    } else this.reset();
  }

  escape(): boolean {
    if (!this.points.length) return false;
    if (this.through) this.through = null;
    else this.reset();
    return true;
  }

  hint(): string {
    return draftHint(this.kind, this.d, this.points.length, this.seg, !!this.through);
  }

  tracker(): TrackerField[] | null {
    const a = this.points[this.points.length - 1];
    if (!a || !this.cur) return null;
    if (this.box) return boxFields(this.box, this.points, this.cur, this.s.typed);
    if (!this.lineStep) return null;
    const round = this.kind === 'circle' || this.kind === 'arc';
    return draftTracker(a, this.cur, this.s.typed, round, this.host.fine);
  }
}
