// Zkontrolovat změny podkladů (navrh-situace 6.3, maketa PK2) bez obrazovky: stáhne stejné výřezy znovu a porovná je
// s uloženými. Projekt mění až Nahradit, příkazem jádra.
import {
  compareParcels,
  fetchPhoto,
  fetchSiteParcels,
  gridBox,
  photoPixels,
  type JtskBox,
  type Model,
  type Parcel,
  type SiteImage,
} from '@bim-light/core';
import { messageOf, type Net } from '../terrain/wizard-data.ts';

export interface CheckRow {
  /** `parcels`, nebo id snímku. */
  readonly key: string;
  readonly name: string;
  readonly when: string;
  readonly state: 'run' | 'same' | 'changed' | 'fail' | 'done';
  readonly text: string;
}
/** Novější data připravená k výměně. */
export type Fresh =
  | { readonly key: 'parcels'; readonly box: JtskBox; readonly parcels: readonly Omit<Parcel, 'id'>[] }
  | { readonly key: string; readonly box: JtskBox; readonly data: string };

/** „2026-12-23“ → „23. 12. 2026“. */
export const dayText = (iso: string | undefined): string =>
  iso ? iso.split('-').reverse().map(Number).join('. ') : 'neznámo kdy';

/** Výřez, ze kterého jsou parcely: okno Přidat podklady, nebo čtverec terénu. */
function parcelsBox(m: Model): JtskBox | null {
  const grid = m.site?.terrain?.sources[0];
  return m.site?.parcelsBox ?? (grid ? gridBox(grid) : null);
}

/** Den, kdy se stáhly nejstarší parcely; parcely z terénu den nemají, platí den terénu. */
const parcelsDay = (m: Model): string | undefined =>
  [...(m.site?.parcels ?? [])].flatMap((p) => p.fetched ?? []).sort()[0] ??
  m.site?.terrain?.sources[0]?.fetched;

const changesText = (n: number, text: string) => {
  const who = n === 1 ? 'parcely' : 'parcel';
  return `Změna u ${n} ${who}: ${text}`;
};

export class BackdropCheck {
  rows: readonly CheckRow[] = [];
  private readonly fresh = new Map<string, Fresh>();
  private closed = false;

  constructor(
    private readonly current: () => Model,
    private readonly net: Net,
    private readonly changed: () => void,
    /** Zapíše novější data jedním krokem Zpět. */
    private readonly apply: (list: readonly Fresh[]) => boolean,
  ) {
    const m = current();
    const row = (key: string, name: string, when: string): CheckRow =>
      ({ key, name, when: `staženo ${when}`, state: 'run', text: 'Ptám se ČÚZK…' }); // prettier-ignore
    const images = this.images;
    const size = (b: JtskBox) => `${Math.round(b.x1 - b.x0)} × ${Math.round(b.y1 - b.y0)} m`;
    this.rows = [
      ...(m.site?.parcels.length && parcelsBox(m) ? [row('parcels', 'Parcely a čísla', dayText(parcelsDay(m)))] : []),
      ...images.map((i) => row(i.id, images.length > 1 ? `Letecký snímek ${size(i.box)}` : 'Letecký snímek', dayText(i.fetched))),
    ]; // prettier-ignore
  }

  private get images(): readonly SiteImage[] {
    return (this.current().site?.images ?? []).filter((i) => i.origin === 'cuzk');
  }

  /** Porovná všechno; služby na sobě nezávisí. */
  start = () => Promise.all(this.rows.map((r) => this.ask(r.key))).then(() => undefined);

  /** Zkusit znovu, co neodpovědělo. */
  retry(key: string): Promise<void> {
    this.set(key, 'run', 'Ptám se ČÚZK…');
    return this.ask(key);
  }

  get changes(): readonly CheckRow[] {
    return this.rows.filter((r) => r.state === 'changed');
  }

  replace = (key: string) => this.write([key]);

  replaceAll = () => this.write(this.changes.map((r) => r.key));

  private write(keys: readonly string[]) {
    const list = keys.flatMap((k) => this.fresh.get(k) ?? []);
    if (list.length && this.apply(list)) list.forEach((f) => this.set(f.key, 'done', 'Nahrazeno'));
  }

  close() {
    this.closed = true;
  }

  private async ask(key: string) {
    try {
      const text = key === 'parcels' ? await this.parcels() : await this.photo(key);
      this.set(key, text ? 'changed' : 'same', text ?? 'Beze změny');
    } catch (e) {
      this.set(key, 'fail', `${messageOf(e)} Zůstává uložená verze.`);
    }
  }

  private async parcels(): Promise<string | null> {
    const box = parcelsBox(this.current()) as JtskBox;
    const { parcels } = await fetchSiteParcels(this.net, box);
    const { count, text } = compareParcels(this.current().site?.parcels ?? [], parcels, box);
    if (count) this.fresh.set('parcels', { key: 'parcels', box, parcels });
    return count ? changesText(count, text) : null;
  }

  private async photo(id: string): Promise<string | null> {
    const i = this.images.find((x) => x.id === id) as SiteImage;
    const data = await fetchPhoto(this.net, i.box, photoPixels(i) ?? 1200);
    if (data === i.data) return null;
    this.fresh.set(id, { key: id, box: i.box, data });
    return 'Je novější snímek';
  }

  private set(key: string, state: CheckRow['state'], text: string) {
    if (this.closed) return;
    this.rows = this.rows.map((r) => (r.key === key ? { ...r, state, text } : r));
    this.changed();
  }
}
