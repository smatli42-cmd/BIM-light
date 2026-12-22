// Nástroj Trám – metody umístění v půdorysu (požadavek uživatele 2026-11-28): pozednice klikem na zeď,
// sloupek bodem (vršek výškou nebo druhým klikem k vaznici), pásek klikem na sloupek a vaznici (strana
// podle kliku), párová kleština klikem na dvě krokve, výměna klikem na dvě sousední krokve (K3), krokev klikem
// do roviny střechy. Každá metoda je jeden příkaz (beam.onWall / post / brace / collarPair / trimmer / rafterAt)
// – stejně jako AI. Překryté prvky (sloupek pod vaznicí): Tab projde prvky pod kurzorem jako ve Výběru
// (připomínka uživatele 2026-11-29, pick-cycle.ts), přednost má role, kterou krok metody čeká.
import {
  beamsAt,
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
import { is3DFocused } from '../../view3d/state.ts';
import { beam3DHint } from '../../view3d/beam-3d.ts';
import { elementTempsOn, newElementTempViews } from '../element-temp.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';
import { PickCycle } from '../../session/pick-cycle.ts';
import { memberCommand, preferRoles } from '../../session/member-pick.ts';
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

/** Výška náhledu sloupku (mm) – jen pro měření v půdorysu. */
const POST_PREVIEW = 2500;

export class BeamPlaceTool implements Tool {
  readonly id = 'beam';
  private first: { id?: Id; point: Vec2 } | null = null;
  private snapRes: SnapResult | null = null;
  private hover: Id | null = null;
  private readonly cycle: PickCycle;

  constructor(private readonly s: Session) {
    this.cycle = new PickCycle(s, { single: true, verb: 'klik použije' });
  }

  private get method() {
    return beamMethod(this.s, 'plan');
  }

  hint(): string {
    if (is3DFocused(this.s)) return beam3DHint(this.s);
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

  /** Prvky pod kurzorem podle kroku metody (přednost má čekaná role). */
  private under(p: PointerInfo): Id[] {
    const [s, m, tol] = [this.s, this.method, this.s.viewport.px(3)];
    if (s.screen.isolate) return [];
    if (m === 'wall') return wallsAt(selectableWallGeometry(s.model, s.view), p.world, tol);
    if (m === 'rafter') return roofsAt(s.model, s.view, p.world, tol);
    if (m === 'post' && !this.first) return [];
    return preferRoles(s.model, beamsAt(s.model, s.view, p.world, tol), m, !!this.first);
  }

  /** Prvek pod kurzorem: první z kandidátů, po Tabu zvýrazněný. */
  private pick(p: PointerInfo): Id | null {
    this.cycle.update(this.under(p));
    return this.cycle.current?.id ?? null;
  }

  down(p: PointerInfo) {
    if (p.button === 2) return void (this.escape() || this.s.setTool('select'));
    if (p.button !== 0) return;
    this.move(p);
    const done = this.click(p);
    if (done !== undefined) this.first = done;
    this.cycle.reset();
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
    const cmd = memberCommand(s, m, { id: this.first.id as Id, at: this.first.point }, { id, at: p.world });
    if (cmd) s.run(cmd.name, cmd.params);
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

  up() {}

  key(k: KeyInfo): boolean {
    if (k.key !== 'Tab' || !this.cycle.next(k.shift)) return false;
    this.hover = this.cycle.current?.id ?? null;
    return true;
  }

  escape(): boolean {
    this.cycle.reset();
    if (!this.first) return false;
    this.first = null;
    return true;
  }

  /** Karta prvku jen po Tabu (kandidát, na který klik použije metodu). */
  hoverTab() {
    return this.cycle.card;
  }

  /** Sloupek u kurzoru: dočasné kóty dřív, než se bod potvrdí (vršek na poloze v půdorysu nic nemění). */
  private postDims() {
    if (!elementTempsOn() || this.method !== 'post' || this.first || !this.snapRes) return [];
    const { point } = this.snapRes;
    const params = { storeyId: this.s.storeyId, point, height: POST_PREVIEW, ...this.common() };
    return newElementTempViews(this.s, this.s.editor.preview('beam.post', params));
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
      tempDims: this.postDims(),
    };
  }

  tracker(): TrackerField[] | null {
    return null;
  }
}
