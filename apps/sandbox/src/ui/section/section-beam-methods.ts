// Metody nástroje Trám v okně řezu (K3, rovina zadání = okno řezu): tažení v rovině řezu (beam.inSection se
// dvěma body – konce na líci / ose jiného trámu nebo desky se připojí, kleština mezi krokvemi = párová),
// průřez kliknutím (vaznice, pozednice kolmo k řezu, délka a poloha z info boxu) a pásek klikem na sloupek
// a vaznici (beam.brace – stejný příkaz jako v půdorysu). Jen parametry příkazů, žádná geometrie.
import { sectionPickAt, sectionToModel, type Id, type Model, type Section, type Vec2 } from '@bim-light/core';
import { beamDefaults, beamTypeOfDefaults, effectiveVAlign } from '../../session/beam-defaults.ts';
import { beamPlaceDefaults } from '../../session/beam-place-defaults.ts';
import type { Session } from '../../session/session.ts';
import { PickCycle } from '../../session/pick-cycle.ts';
import { preferRoles } from '../../session/member-pick.ts';

/** Parametry beam.inSection z bodů výkresu (bez `b` = průřez kolmo k řezu). */
export function inSectionParams(s: Session, sectionId: Id, a: Vec2, b?: Vec2) {
  const d = beamDefaults(s);
  const pd = beamPlaceDefaults(s);
  return {
    sectionId,
    storeyId: s.storeyId,
    a: { u: a.x, z: a.y },
    ...(b ? { b: { u: b.x, z: b.y } } : { length: pd.crossLength, crossPlace: pd.crossPlace }),
    role: d.role,
    typeId: beamTypeOfDefaults(s),
    rotation: d.rotation,
    vAlign: effectiveVAlign(s),
    hAlign: d.hAlign,
    status: s.options.newStatus,
  };
}

/** Trám pod bodem výkresu řezu (nejbližší), nebo null. */
export function beamInSectionAt(m: Model, sec: Section, p: Vec2, tol: number): Id | null {
  return sectionPickAt(m, sec, p, tol).find((id) => m.elements[id]?.category === 'beam') ?? null;
}

/**
 * Pásek klikem v řezu: strana podle místa kliku podél vaznice (podélný řez), u příčného řezu do hloubky
 * pohledu (pásek je za rovinou řezu vidět).
 */
export function braceParams(s: Session, sec: Section, postId: Id, purlinId: Id, click: Vec2) {
  const m = s.model;
  const [post, purlin] = [m.elements[postId], m.elements[purlinId]];
  if (post?.category !== 'beam' || purlin?.category !== 'beam') return null;
  const d = { x: purlin.end.x - purlin.start.x, y: purlin.end.y - purlin.start.y };
  const q = sectionToModel(m, sec, click);
  const along = (q.x - post.start.x) * d.x + (q.y - post.start.y) * d.y;
  const len = Math.hypot(d.x, d.y) || 1;
  const look = sectionLook(m, sec);
  const toward = Math.abs(along) / len > 50 ? along : look.x * d.x + look.y * d.y;
  const pd = beamPlaceDefaults(s);
  return {
    postId,
    purlinId,
    side: toward >= 0 ? 1 : -1,
    angle: pd.braceAngle,
    footHeight: pd.braceFootHeight,
    typeId: beamTypeOfDefaults(s),
    status: s.options.newStatus,
  };
}

/** Směr pohledu řezu v půdorysu (do hloubky). */
function sectionLook(m: Model, sec: Section): Vec2 {
  const a = sectionToModel(m, sec, { x: 0, y: 0 });
  const b = sectionToModel(m, sec, { x: 0, y: 0 }, 1000);
  return { x: (b.x - a.x) / 1000, y: (b.y - a.y) / 1000 };
}

/**
 * Pásek klikem v okně řezu: klik na sloupek, klik na vaznici. Prvky pod kurzorem s přednostní rolí kroku,
 * Tab projde ostatní (připomínka uživatele 2026-11-29; pick-cycle.ts jako ve Výběru).
 */
export class SectionBracePick {
  /** První kliknutý sloupek. */
  post: Id | null = null;
  private readonly cycle: PickCycle;

  constructor(
    private readonly s: Session,
    private readonly sectionId: Id,
    private readonly tol: () => number,
  ) {
    this.cycle = new PickCycle(s, { single: true, verb: 'klik použije' });
  }

  /** Kandidáti pod bodem výkresu (trámy, přednost sloupek / vaznice podle kroku). */
  move(p: Vec2) {
    const sec = this.s.model.sections[this.sectionId];
    const m = this.s.model;
    const ids = sec
      ? sectionPickAt(m, sec, p, this.tol()).filter((id) => m.elements[id]?.category === 'beam')
      : [];
    this.cycle.update(preferRoles(m, ids, 'brace', !!this.post));
  }

  get highlighted(): readonly Id[] {
    return this.cycle.current ? [this.cycle.current.id] : [];
  }

  tab(back = false): boolean {
    return this.cycle.next(back);
  }

  get card() {
    return this.cycle.card;
  }

  click(p: Vec2) {
    const sec = this.s.model.sections[this.sectionId];
    this.move(p);
    const id = this.cycle.current?.id ?? null;
    this.cycle.reset();
    if (!sec || !id) return void this.s.toast('Klikni na trám.', 'bad');
    if (!this.post || this.post === id) return void (this.post = id);
    const params = braceParams(this.s, sec, this.post, id, p);
    if (params) this.s.run('beam.brace', params);
    this.post = null;
  }

  escape(): boolean {
    this.cycle.reset();
    if (!this.post) return false;
    this.post = null;
    return true;
  }
}
