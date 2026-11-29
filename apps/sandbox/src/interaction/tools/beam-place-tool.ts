// Nástroj Trám – metody umístění v půdorysu (požadavek uživatele 2026-11-28): pozednice klikem na zeď,
// sloupek bodem (vršek výškou nebo druhým klikem k vaznici), pásek klikem na sloupek a vaznici (strana
// podle kliku), párová kleština klikem na dvě krokve, výměna klikem na dvě sousední krokve (K3), krokev klikem
// do roviny střechy. Každá metoda je jeden příkaz (beam.onWall / post / brace / collarPair / trimmer / rafterAt)
// – stejně jako AI.
import {
  roofsAt,
  selectableWallGeometry,
  wallsAt,
  type Id,
  type SnapResult,
  type Vec2,
} from '@bim-light/core';
import { beamDefaults, beamTypeOfDefaults } from '../../session/beam-defaults.ts';
import { beamMethod, beamPlaceDefaults, type BeamMethod } from '../../session/beam-place-defaults.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { beamUnder } from './select/beam-modes.ts';
import { snapLabel } from './wall-chain.ts';

const HINTS: Record<BeamMethod, [string, string]> = {
  line: ['', ''],
  cross: ['', ''],
  trimmer: [
    'Klikni na krokev v místě výměny.',
    'Klikni na sousední krokev – výměna kolmo na první krokev, konce k lícům krokví.',
  ],
  wall: ['Klikni na zeď – pozednice na její koruně (výška z vršku zdi).', ''],
  post: [
    'Klikni na místo sloupku (přichytí se k ose vaznice, kleštiny…).',
    'Klikni na prvek, ke kterému se vršek připojí (vaznice, kleština, strop).',
  ],
  brace: ['Klikni na sloupek.', 'Klikni na vaznici na straně, kam má pásek vést.'],
  collar: [
    'Klikni na krokev.',
    'Klikni na protější krokev – kleštiny po obou stranách ve výšce z info boxu.',
  ],
  rafter: ['Klikni do šikmé plochy střechy – krokev ve spádnici od okapu ke hřebeni.', ''],
};

export class BeamPlaceTool implements Tool {
  readonly id = 'beam';
  private first: { id?: Id; point: Vec2 } | null = null;
  private snapRes: SnapResult | null = null;
  private hover: Id | null = null;

  constructor(private readonly s: Session) {}

  private get method() {
    return beamMethod(this.s, 'plan');
  }

  hint(): string {
    return HINTS[this.method][this.first ? 1 : 0];
  }

  private common() {
    const status = this.s.options.newStatus;
    const typeId = beamTypeOfDefaults(this.s);
    return { typeId, status };
  }

  move(p: PointerInfo) {
    this.snapRes = this.method === 'post' && !this.first ? this.s.snap(p.world, { alt: p.alt }) : null;
    this.hover = this.pick(p);
  }

  /** Prvek pod kurzorem podle kroku metody. */
  private pick(p: PointerInfo): Id | null {
    const m = this.method;
    if (m === 'wall')
      return (
        wallsAt(selectableWallGeometry(this.s.model, this.s.view), p.world, this.s.viewport.px(3))[0] ?? null
      );
    if (m === 'rafter') return roofsAt(this.s.model, this.s.view, p.world, this.s.viewport.px(3))[0] ?? null;
    if (m === 'post' && !this.first) return null;
    return beamUnder(this.s, p) ?? null;
  }

  down(p: PointerInfo) {
    if (p.button === 2) return void (this.escape() || this.s.setTool('select'));
    if (p.button !== 0) return;
    this.move(p);
    const done = this.click(p);
    if (done !== undefined) this.first = done;
  }

  /** Zpracuje klik; vrací nový stav prvního kliku (undefined = beze změny). */
  private click(p: PointerInfo): { id?: Id; point: Vec2 } | null | undefined {
    const s = this.s;
    const m = this.method;
    const id = this.hover;
    const c = this.common();
    if (m === 'wall') {
      if (!id) return void s.toast('Klikni na zeď.', 'bad');
      s.run('beam.onWall', { wallIds: [id], align: beamPlaceDefaults(s).wallAlign, ...c });
      return null;
    }
    if (m === 'rafter') {
      if (!id) return void s.toast('Klikni do střechy.', 'bad');
      s.run('beam.rafterAt', { roofId: id, point: p.world, ...c });
      return null;
    }
    if (m === 'post') return this.post(p, id);
    if (!this.first) return id ? { id, point: p.world } : void s.toast('Klikni na trám.', 'bad');
    if (!id || id === this.first.id) return void s.toast('Klikni na druhý trám.', 'bad');
    if (m === 'brace') this.brace(this.first.id as Id, id, p.world);
    else if (m === 'trimmer')
      s.run('beam.trimmer', { rafterIds: [this.first.id, id], at: this.first.point, ...c });
    else s.run('beam.collarPair', { rafterIds: [this.first.id, id], z: beamDefaults(s).startZ, ...c });
    return null;
  }

  private post(p: PointerInfo, id: Id | null) {
    const s = this.s;
    const c = this.common();
    const point = this.first?.point ?? this.snapRes?.point ?? p.world;
    const byHeight = beamPlaceDefaults(s).postTop === 'height';
    if (!this.first && !byHeight) return { point };
    const top = byHeight ? { height: beamDefaults(s).endZ } : id ? { topId: id } : null;
    if (!top) return void s.toast('Klikni na prvek nad sloupkem (vaznice, kleština).', 'bad');
    s.run('beam.post', { storeyId: s.storeyId, point, ...top, ...c });
    return null;
  }

  private brace(postId: Id, purlinId: Id, at: Vec2) {
    const s = this.s;
    const [post, purlin] = [s.model.elements[postId], s.model.elements[purlinId]];
    if (post?.category !== 'beam' || purlin?.category !== 'beam') return;
    const d = { x: purlin.end.x - purlin.start.x, y: purlin.end.y - purlin.start.y };
    const side = (at.x - post.start.x) * d.x + (at.y - post.start.y) * d.y >= 0 ? 1 : -1;
    const pd = beamPlaceDefaults(s);
    s.run('beam.brace', { postId, purlinId, side, angle: pd.braceAngle, arm: pd.braceArm, ...this.common() });
  }

  up() {}

  key(_k: KeyInfo): boolean {
    return false;
  }

  escape(): boolean {
    if (!this.first) return false;
    this.first = null;
    return true;
  }

  overlay(): Overlay {
    const r = this.snapRes;
    const snap = r?.snap ? { point: r.point, label: snapLabel(r) } : null;
    return {
      snap,
      guides: r?.guides ?? [],
      ...(this.hover && { hover: [this.hover] }),
      ...(this.first?.id && { selected: [this.first.id] }),
      markers: this.first && !this.first.id ? [this.first.point] : [],
    };
  }

  tracker(): TrackerField[] | null {
    return null;
  }
}
