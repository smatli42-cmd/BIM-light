// Vložení zařízení do podhledu (návrh podhledů P7, maketa): dlaždice nabije kurzor, klik do podhledu položí kus nebo celou
// řadu bodovek, která se rozdělí sama. Hned potom je vybraná a její míry jsou v panelu.
import {
  fixtureGhost,
  fixtureSpot,
  takenText,
  tileTaken,
  type FixtureKind,
  type Vec2,
} from '@bim-light/core';
import { flag } from '../../../flags.ts';
import { drawingInFront } from '../../../session/ceiling-view.ts';
import type { Session } from '../../../session/session.ts';
import type { Mode } from '../../mode.ts';
import type { Overlay, PointerInfo } from '../../types.ts';
import { SelectTool } from './select-tool.ts';

/** Druhy zařízení a řada bodovek. */
export type FixtureTile = FixtureKind | 'row';

const mm = (v: number) => Math.round(v).toLocaleString('cs-CZ');

export class FixturePlaceMode implements Mode {
  active = true;
  readonly hint: string;
  private at: Vec2 | null = null;
  private free = false;

  constructor(
    private readonly s: Session,
    readonly tile: FixtureTile,
  ) {
    this.hint =
      tile === 'row'
        ? 'Klikněte do úrovně, bodovky se v ní rozdělí samy. Esc zruší.'
        : 'Klikněte do podhledu. Esc zruší.';
  }

  move(p: PointerInfo) {
    const { s, tile } = this;
    const row = tile === 'row';
    const kind = row || !flag('podhledy-kazety') ? undefined : tile;
    this.free = p.alt || !kind;
    this.at = fixtureSpot(s.model, s.view.storeyId, p.world, p.alt || row, kind);
  }

  down(p: PointerInfo): boolean {
    if (p.button !== 0) this.escape();
    else {
      this.move(p);
      this.place();
    }
    return true;
  }

  private place() {
    const { s, at, tile } = this;
    if (!at) return s.toast('Klikněte do plochy podhledu.', 'bad');
    const of = { storeyId: s.view.storeyId, status: 'new', variant: { kind: 'main' } } as const;
    const taken = this.free ? null : tileTaken(s.model, of, at);
    if (taken) return s.toast(`${takenText(taken)} S Alt ho položíte volně.`, 'bad');
    const where = { storeyId: s.view.storeyId, point: at };
    const r =
      tile === 'row'
        ? s.run('ceiling.arrayFixtures', where)
        : s.run('ceiling.addFixture', { ...where, kind: tile });
    if (!r.ok) return;
    this.active = false;
    s.selection.only('electroIds', r.created);
  }

  up() {}

  escape() {
    this.active = false;
  }

  overlay(): Overlay {
    const { s, at, tile } = this;
    if (!at) return {};
    const row = tile === 'row';
    const g = fixtureGhost(s.model, s.view.storeyId, row ? 'spot' : tile, at, row);
    const label = g.row && `${g.row.count} ks, od stěny ${mm(g.row.side)}`;
    return { ghosts: g.rings, snap: label ? { point: at, label } : null };
  }
}

/** Nabitá dlaždice; null = nic se nevkládá. */
export function addingFixture(s: Session): FixtureTile | null {
  const mode = s.tool instanceof SelectTool ? s.tool.running : null;
  return mode instanceof FixturePlaceMode ? mode.tile : null;
}

/** Klik na dlaždici: nabije kurzor, druhý klik na tutéž ho vybije. */
export function pickFixtureTile(s: Session, tile: FixtureTile) {
  const { tool } = s;
  if (!(tool instanceof SelectTool)) return;
  const again = addingFixture(s) === tile;
  drawingInFront(s);
  tool.setMode(again ? null : new FixturePlaceMode(s, tile));
  s.changed();
}
