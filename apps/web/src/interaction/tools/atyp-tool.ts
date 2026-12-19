// Nástroj Moje atypy (A5b 4; navrh-atyp-nabytek-2 3.13): vybraná položka knihovny visí pod kurzorem jako obrys
// kusů, mezerník ji otočí o 90° (Revit), klik ji vloží vcelku příkazem atypLibrary.place (jeden krok Zpět).
// Atyp (skříň, stůl) se u stěny postaví zády k líci jako nástroj Skříň (Alt vypne), sestava stojí volně – bod
// = střed jejího půdorysu.
import {
  placeCabinetAt,
  placedOutlines,
  summarizeAtypEntry,
  type AtypEntry,
  type Vec2,
} from '@bim-light/core';
import { atypPlacing, entryParam } from '../../session/atyp-library.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

export class AtypTool implements Tool {
  readonly id = 'atyp';
  private at: Vec2 | null = null;
  private alt = false;
  private turn = 0;
  private size: { e: AtypEntry; width: number; depth: number } | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return 'Klikni: vloží se vybraná položka z Moje atypy (atyp u zdi zády ke stěně, Alt vypne). Mezerník otočí o 90°. Esc ukončí.';
  }

  private dims(e: AtypEntry) {
    if (this.size?.e !== e) this.size = { e, ...summarizeAtypEntry(e).size };
    return this.size;
  }

  /** Kam se položka vloží: bod pro příkaz a poloha obrysu. */
  private where(e: AtypEntry, at: Vec2) {
    const free = {
      point: at,
      rotation: this.turn,
      wallId: null as string | null,
      pose: { point: at, rotation: this.turn },
    };
    if (e.kind === 'assembly' || this.alt) return free;
    const d = this.dims(e);
    const pl = placeCabinetAt(this.s.model, this.s.storeyId, at, d.width, d.depth);
    if (!pl.wallId) return free;
    return {
      point: at,
      rotation: pl.angle,
      wallId: pl.wallId,
      pose: { point: pl.position, rotation: pl.angle },
    };
  }

  down(p: PointerInfo) {
    const e = atypPlacing();
    const entry = e ? entryParam(e.id) : null;
    if (p.button !== 0 || !e || !entry) return;
    this.alt = p.alt;
    const w = this.where(e, p.world);
    const at = w.wallId ? { wallId: w.wallId } : { storeyId: this.s.storeyId, rotation: w.rotation };
    this.s.run('atypLibrary.place', { entry, point: w.point, ...at, status: this.s.options.newStatus });
  }

  move(p: PointerInfo) {
    this.at = p.world;
    this.alt = p.alt;
  }

  up() {}

  key(k: KeyInfo): boolean {
    if (k.key !== ' ') return false;
    this.turn = (this.turn + 90) % 360;
    this.s.changed();
    return true;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    const e = atypPlacing();
    if (!this.at || !e) return {};
    return { ghosts: placedOutlines(e, this.where(e, this.at).pose) };
  }

  tracker(): readonly TrackerField[] | null {
    const e = atypPlacing();
    if (!e) return [{ label: 'Moje atypy', value: 'nic nevybráno', active: true }];
    const d = this.dims(e);
    return [{ label: e.name, value: `${d.width} × ${d.depth} mm, ${this.turn}°`, active: true }];
  }
}
