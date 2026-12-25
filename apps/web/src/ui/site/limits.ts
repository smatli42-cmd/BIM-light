// Ochrany a omezení v místě (navrh-situace 6.8, maketa OM1) bez obrazovky: na síť jde až Zjistit, řádky přicházejí
// postupně a do projektu se uloží najednou příkazem jádra.
import {
  askedPlace,
  fetchLimits,
  limitDays,
  limitDayText,
  limitLines,
  limitsCommand,
  movedNote,
  NO_LIMIT_PLACE,
  type AskedPlace,
  type LimitKind,
  type LimitLine,
  type LimitRow,
  type Model,
  type StoreCommand,
} from '@bim-light/core';
import { messageOf, type Net } from '../terrain/wizard-data.ts';

export interface ShownLimit extends LimitLine {
  /** Služba se právě ptá. */
  readonly run: boolean;
  /** „údaj z 25. 12. 2026“, když je starší než poslední zjištění, nebo když služba teď neodpověděla. */
  readonly older: string | null;
}

export class LimitsFinder {
  busy = false;
  error: string | null = null;
  private readonly fresh = new Map<LimitKind, LimitRow>();
  private closed = false;

  constructor(
    private readonly current: () => Model,
    private readonly net: Net,
    private readonly day: string,
    private readonly changed: () => void,
    /** Uloží zjištěné jedním krokem Zpět. */
    private readonly apply: (c: StoreCommand) => boolean,
  ) {}

  /** Místo, na které se zeptá; null = projekt nemá polohu. */
  get place(): AskedPlace | null {
    return askedPlace(this.current());
  }

  /** V projektu už seznam je. */
  get known(): boolean {
    return !!this.current().site?.limits;
  }

  /** Upozornění nad seznamem: chybí poloha, seznam je pro jiné místo, nebo se zjištění nepovedlo. */
  get problem(): string | null {
    if (this.error) return this.error;
    return (this.place ? null : NO_LIMIT_PLACE) ?? movedNote(this.current());
  }

  /** „zjištěno 25. 12. 2026“ */
  get when(): string {
    const last = this.lastDay;
    return last ? `zjištěno ${limitDayText(last)}` : 'zatím nezjištěno';
  }

  private get lastDay(): string | undefined {
    return limitDays(this.current().site?.limits).at(-1);
  }

  get lines(): readonly ShownLimit[] {
    const last = this.lastDay;
    return limitLines(this.current()).map((saved) => {
      const row = this.busy ? this.fresh.get(saved.kind) : undefined;
      const line: LimitLine = row ? { kind: row.kind, state: row.state, text: row.text, row } : saved;
      const day = line.row?.checked;
      return {
        ...line,
        run: this.busy && !row,
        older: this.busy || !day ? null : this.olderText(saved, day, last),
      };
    });
  }

  private olderText(l: LimitLine, day: string, last: string | undefined): string | null {
    const silent = this.fresh.get(l.kind)?.state === 'unknown' && l.state !== 'unknown';
    if (silent) return `teď nezjištěno, údaj z ${limitDayText(day)}`;
    return day === last ? null : `údaj z ${limitDayText(day)}`;
  }

  async find(): Promise<void> {
    const place = this.place;
    if (!place || this.busy) return;
    this.busy = true;
    this.error = null;
    this.fresh.clear();
    this.changed();
    try {
      const { rows } = await fetchLimits(this.net, place, this.day, (r) => {
        this.fresh.set(r.kind, r);
        if (!this.closed) this.changed();
      });
      if (!this.closed && !this.apply(limitsCommand(place, rows)))
        this.error = 'Seznam se nepodařilo uložit.';
    } catch (e) {
      this.error = messageOf(e);
    }
    this.busy = false;
    if (!this.closed) this.changed();
  }

  close() {
    this.closed = true;
  }
}
