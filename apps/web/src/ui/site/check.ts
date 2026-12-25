// Zkontrolovat změny podkladů (navrh-situace 6.3, maketa PK2) bez obrazovky: stáhne stejné výřezy znovu a porovná je
// s uloženými. Projekt mění až Nahradit, příkazem jádra.
import {
  compareParcels,
  fetchAreas,
  fetchCadastre,
  fetchCadastreImage,
  fetchNames,
  fetchNetwork,
  fetchPhoto,
  fetchSiteParcels,
  fetchSurvey,
  fetchTopo,
  gridBox,
  imageName,
  photoPixels,
  type CadastreMap,
  type FetchedParts,
  type JtskBox,
  type Model,
  type SiteImage,
  type SiteNames,
} from '@bim-light/core';
import { messageOf, type Net } from '../terrain/wizard-data.ts';

export interface CheckRow {
  /** `parcels`, `cadastre`, `names`, nebo id obrázku. */
  readonly key: string;
  readonly name: string;
  readonly when: string;
  readonly state: 'run' | 'same' | 'changed' | 'fail' | 'done';
  readonly text: string;
}
/** Novější data připravená k výměně: kresba, nebo obsah obrázku s id `key`. */
export interface Fresh {
  readonly key: string;
  readonly box: JtskBox;
  readonly parts?: FetchedParts;
  readonly data?: string;
}
const FETCH_IMAGE = { map: fetchTopo, cadastre: fetchCadastreImage, survey: fetchSurvey } as const;

/** Stejný výřez obrázku znovu ze stejné služby. */
function fetchImage(net: Net, i: SiteImage): Promise<string> {
  const px = photoPixels(i) ?? { w: 1200, h: 1200 };
  if (i.layer) return fetchNetwork(net, i.box, px, i.layer);
  return (i.kind && i.kind !== 'network' ? FETCH_IMAGE[i.kind] : fetchPhoto)(net, i.box, px);
}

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
    const twins = (i: SiteImage) => images.filter((x) => x.kind === i.kind && x.layer === i.layer).length > 1;
    const size = (b: JtskBox) => `${Math.round(b.x1 - b.x0)} × ${Math.round(b.y1 - b.y0)} m`;
    this.rows = [
      ...(m.site?.parcels.length && parcelsBox(m) ? [row('parcels', 'Parcely a čísla', dayText(parcelsDay(m)))] : []),
      ...(m.site?.cadastre?.origin === 'cuzk' ? [row('cadastre', 'Katastrální mapa', dayText(m.site.cadastre.fetched))] : []),
      ...(m.site?.names?.origin === 'cuzk' ? [row('names', 'Názvy ulic a adresy', dayText(m.site.names.fetched))] : []),
      ...images.map((i) => row(i.id, twins(i) ? `${imageName(i)} ${size(i.box)}` : imageName(i), dayText(i.fetched))),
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
      const text = await (key === 'parcels'
        ? this.parcels()
        : key === 'cadastre'
          ? this.cadastre()
          : key === 'names'
            ? this.names()
            : this.image(key));
      this.set(key, text ? 'changed' : 'same', text ?? 'Beze změny');
    } catch (e) {
      this.set(key, 'fail', `${messageOf(e)} Zůstává uložená verze.`);
    }
  }

  private async parcels(): Promise<string | null> {
    const box = parcelsBox(this.current()) as JtskBox;
    const { parcels } = await fetchSiteParcels(this.net, box);
    const { count, text } = compareParcels(this.current().site?.parcels ?? [], parcels, box);
    if (count) this.fresh.set('parcels', { key: 'parcels', box, parts: { parcels } });
    return count ? changesText(count, text) : null;
  }

  private async cadastre(): Promise<string | null> {
    const old = this.current().site?.cadastre as CadastreMap;
    const areas = await fetchAreas(this.net, old.box);
    const cadastre = await fetchCadastre(this.net, old.box, areas);
    const drawn = (c: typeof cadastre) => JSON.stringify([c.lines, c.marks, c.buildings]);
    if (drawn(cadastre) === drawn(old)) return null;
    this.fresh.set('cadastre', { key: 'cadastre', box: old.box, parts: { cadastre, areas } });
    return cadastre.dated ? `Je novější mapa, stav k ${dayText(cadastre.dated)}` : 'Je novější mapa';
  }

  private async names(): Promise<string | null> {
    const old = this.current().site?.names as SiteNames;
    const names = await fetchNames(this.net, old.box);
    const list = (n: typeof names) => JSON.stringify([n.streets, n.addresses]);
    if (list(names) === list(old)) return null;
    this.fresh.set('names', { key: 'names', box: old.box, parts: { names } });
    return 'Názvy ulic nebo adresy se změnily';
  }

  private async image(id: string): Promise<string | null> {
    const i = this.images.find((x) => x.id === id) as SiteImage;
    const data = await fetchImage(this.net, i);
    if (data === i.data) return null;
    this.fresh.set(id, { key: id, box: i.box, data });
    return i.kind ? 'Je novější mapa' : 'Je novější snímek';
  }

  private set(key: string, state: CheckRow['state'], text: string) {
    if (this.closed) return;
    this.rows = this.rows.map((r) => (r.key === key ? { ...r, state, text } : r));
    this.changed();
  }
}
