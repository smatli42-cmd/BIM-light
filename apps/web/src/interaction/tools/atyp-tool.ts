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
import { furnitureUi, setFurnitureUi } from '../../session/furniture-library-state.ts';
import type { Session } from '../../session/session.ts';
import type { KeyInfo, Overlay, PointerInfo, Tool, TrackerField } from '../types.ts';

export class AtypTool implements Tool {
  readonly id = 'atyp';
  private at: Vec2 | null = null;
  private alt = false;
  private size: { e: AtypEntry; width: number; depth: number } | null = null;

  constructor(private readonly s: Session) {}

  hint(): string {
    return 'Klikni: vloží se vybraná položka z Moje atypy (atyp u zdi zády ke stěně, Alt vypne). Mezerník otočí o 90°. Esc ukončí.';
  }

  /** Natočení z info boxu Nábytek (mezerník přičte 90°). */
  private get turn() {
    return furnitureUi(this.s).turn;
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
    const lift = furnitureUi(this.s).lift;
    const pl = placeCabinetAt(this.s.model, this.s.storeyId, at, d.width, d.depth, lift || 0);
    if (!pl.wallId) return free;
    return {
      point: pl.point,
      rotation: pl.angle,
      wallId: pl.wallId,
      pose: { point: pl.position, rotation: pl.angle },
    };
  }

  private place(p: PointerInfo) {
    const e = atypPlacing(this.s);
    const entry = e ? entryParam(this.s, e.id) : null;
    if (!e || !entry) return;
    this.alt = p.alt;
    const w = this.where(e, p.world);
    const at = w.wallId ? { wallId: w.wallId } : { storeyId: this.s.storeyId, rotation: w.rotation };
    const lift = furnitureUi(this.s).lift;
    this.s.run('atypLibrary.place', {
      entry,
      point: w.point,
      ...at,
      ...(lift && { elevation: lift }),
      status: this.s.options.newStatus,
    });
  }

  down(p: PointerInfo) {
    if (p.button !== 0) return;
    // Klik ve výkresu ruší nepuštěné tažení z okna Knihovna (puštěné mimo plátno).
    if (furnitureUi(this.s).drop) setFurnitureUi(this.s, { drop: false });
    this.place(p);
  }

  move(p: PointerInfo) {
    this.at = p.world;
    this.alt = p.alt;
  }

  /** Puštění kusu přetaženého z okna Knihovna (maketa Moje atypy bod 3). */
  up(p: PointerInfo) {
    if (!furnitureUi(this.s).drop) return;
    setFurnitureUi(this.s, { drop: false });
    this.place(p);
  }

  key(k: KeyInfo): boolean {
    if (k.key !== ' ') return false;
    setFurnitureUi(this.s, { turn: (this.turn + 90) % 360 });
    return true;
  }

  escape(): boolean {
    return false;
  }

  overlay(): Overlay {
    const e = atypPlacing(this.s);
    if (!this.at || !e) return {};
    return { ghosts: placedOutlines(e, this.where(e, this.at).pose) };
  }

  tracker(): readonly TrackerField[] | null {
    const e = atypPlacing(this.s);
    if (!e) return [{ label: 'Moje atypy', value: 'nic nevybráno', active: true }];
    const d = this.dims(e);
    return [{ label: e.name, value: `${d.width} × ${d.depth} mm, ${this.turn}°`, active: true }];
  }
}
