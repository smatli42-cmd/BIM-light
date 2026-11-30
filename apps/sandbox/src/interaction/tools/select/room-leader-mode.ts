// Úchyty odkazové čáry razítka místnosti (pokyn uživatele 2026-11-30; Revit Room Tag – Leader, Elbow,
// Add Elbow): u vybrané místnosti čtvereček na každém lomu a na konci (táhnout nebo klik a druhý klik),
// kolečko v půlce úseku (tažení přidá lom). Přichytává se (Alt vypne), lom blízko přímky sousedů se srovná
// a zmizí (pravidlo v jádře), napsané číslo = vzdálenost od výchozího místa ve směru kurzoru, Del lom
// odebere, pravý klik na lom nabídne odebrání. Každá úprava je jeden příkaz z registru (jedno Undo).
import {
  add,
  dot,
  mid,
  mul,
  norm,
  partVisible,
  roomLeaderInView,
  sub,
  type Id,
  type Model,
  type Vec2,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { SlabGripView } from '../../hits.ts';
import { deltaFields, trackerMm } from '../../tracker-fields.ts';
import type { KeyInfo, Overlay, PointerInfo, TrackerField } from '../../types.ts';
import { ClickOrDrag } from './click-or-drag.ts';

/** Body čáry vybrané místnosti v pohledu (jen nástroj Výběr a viditelná položka stylu). */
function leaderOfSelected(s: Session): { id: Id; pts: Vec2[] } | null {
  const id = s.selection.singleRoom;
  const r = id ? s.model.rooms[id] : undefined;
  if (!r?.tagLeader || s.tool.id !== 'select' || r.storeyId !== s.view.storeyId) return null;
  if (!partVisible(s.model.display, s.view, 'room.tagLeader')) return null;
  const pts = roomLeaderInView(s.model, s.view, r);
  return pts ? { id: r.id, pts } : null;
}

/** Úchyty: index 0…n−1 = lomy, n = konec (čtverečky); kolečko v půlce úseku (index = úsek). */
export function roomLeaderGrips(s: Session): SlabGripView[] {
  const l = leaderOfSelected(s);
  if (!l) return [];
  const g = (end: 'vertex' | 'mid', index: number, q: Vec2): SlabGripView => ({
    kind: 'roomLeader',
    id: l.id,
    index,
    end,
    at: s.viewport.toScreen(q),
  });
  const vertices = l.pts.slice(1).map((q, i) => g('vertex', i, q));
  const mids = l.pts.slice(1).map((q, i) => g('mid', i, mid(l.pts[i] as Vec2, q)));
  return [...vertices, ...mids];
}

/** Bod q srovnaný na přímku a–b, když je od ní blíž než tol (lom pak jádro zruší). */
function straighten(q: Vec2, a: Vec2, b: Vec2, tol: number): Vec2 {
  const d = norm(sub(b, a));
  const onLine = add(a, mul(d, dot(sub(q, a), d)));
  return Math.hypot(q.x - onLine.x, q.y - onLine.y) < tol ? onLine : q;
}

export class RoomLeaderMode extends ClickOrDrag {
  readonly hint =
    'Táhni bod čáry (nebo napiš vzdálenost a Enter); srovnaný lom zmizí. Del odebere lom, Esc zruší, Alt vypne přichytávání.';
  private point: Vec2;
  private readonly origin: Vec2;
  private readonly pts: readonly Vec2[];
  private preview: Model | null = null;

  constructor(
    s: Session,
    private readonly id: Id,
    private readonly g: SlabGripView,
    start: PointerInfo,
  ) {
    super(s, start, true);
    this.pts = leaderOfSelected(s)?.pts ?? [];
    const k = g.index + 1;
    this.origin =
      g.end === 'mid'
        ? mid(this.pts[g.index] ?? start.world, this.pts[k] ?? start.world)
        : (this.pts[k] ?? start.world);
    this.point = this.origin;
  }

  /** Sousedé taženého bodu (pro srovnání do přímky); konec čáry se nesrovnává. */
  private neighbours(): [Vec2, Vec2] | null {
    const k = this.g.index;
    const a = this.pts[k];
    const b = this.pts[this.g.end === 'mid' ? k + 1 : k + 2];
    return a && b ? [a, b] : null;
  }

  private command(point: Vec2): [string, Record<string, unknown>] {
    const p = { roomId: this.id, point };
    return this.g.end === 'mid'
      ? ['room.addTagLeaderElbow', { ...p, segment: this.g.index }]
      : ['room.moveTagLeaderPoint', { ...p, index: this.g.index }];
  }

  protected update(p: PointerInfo) {
    this.last = p;
    const snapped = this.s.snap(p.world, { alt: p.alt, exclude: new Set([this.id]) }).point;
    const typed = this.typedValue();
    const dir = norm(sub(snapped, this.origin));
    let q = typed !== null && (dir.x || dir.y) ? add(this.origin, mul(dir, typed)) : snapped;
    const nb = this.neighbours();
    if (nb && typed === null && !p.alt) q = straighten(q, nb[0], nb[1], this.s.viewport.px(6));
    this.point = q;
    const [name, params] = this.command(q);
    this.preview = this.moved || !this.dragging ? this.s.editor.preview(name, params) : null;
  }

  protected finish() {
    this.done();
    this.preview = null;
    if (Math.hypot(this.point.x - this.origin.x, this.point.y - this.origin.y) < 0.5) return;
    const [name, params] = this.command(this.point);
    this.s.run(name, params);
  }

  override key(k: KeyInfo): boolean {
    if (k.key === 'Delete' && this.g.end === 'vertex' && removeElbow(this.s, this.g)) {
      this.done();
      return true;
    }
    return super.key(k);
  }

  tracker(): TrackerField[] {
    const t = this.s.typed.len;
    const d = Math.hypot(this.point.x - this.origin.x, this.point.y - this.origin.y);
    return [
      { label: 'Vzdálenost', value: t !== '' ? `${t}▏` : trackerMm(d), active: true },
      ...deltaFields(this.origin, this.point),
    ];
  }

  overlay(): Overlay {
    return { previewModel: this.preview, markers: [this.point], selected: [this.id] };
  }
}

/** Úchyt je lom (ne konec čáry)? */
const isElbow = (s: Session, g: SlabGripView) =>
  g.kind === 'roomLeader' &&
  g.end === 'vertex' &&
  g.index < (s.model.rooms[g.id]?.tagLeader?.elbows.length ?? 0);

function removeElbow(s: Session, g: SlabGripView): boolean {
  if (!isElbow(s, g)) return false;
  s.run('room.removeTagLeaderElbow', { roomId: g.id, index: g.index });
  return true;
}

/** Pravý klik na lom: nabídka Odebrat lom (true = nabídka otevřena). */
export function roomLeaderMenu(s: Session, g: SlabGripView, at: Vec2): boolean {
  if (!isElbow(s, g)) return false;
  s.menu = {
    title: 'Lom odkazové čáry',
    at,
    items: [{ label: 'Odebrat lom', action: () => removeElbow(s, g) }],
  };
  return true;
}
