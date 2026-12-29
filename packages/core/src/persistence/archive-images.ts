// Letecké snímky pozemku v průběžném ukládání (navrh-teren kap. 5): snímek má stovky kB a nemění se, proto se
// ukládá jednou vedle verzí a text verze na něj jen odkazuje. Soubor .bim má snímek pořád celý v sobě.
import type { IntegrityIssue } from '../integrity/types.ts';
import type { Model } from '../model/types.ts';
import type { ArchiveImages, ArchiveStore } from './archive.ts';

const PREFIX = 'snimek:';

/** Klíč podle obsahu: stejný snímek = stejný klíč, jiný snímek starý nepřepíše. */
function keyOf(project: string, data: string): string {
  let [a, b] = [0x811c9dc5, 0x1000193];
  for (let i = 0; i < data.length; i++) {
    a = Math.imul(a ^ data.charCodeAt(i), 0x01000193);
    b = Math.imul(b + data.charCodeAt(i), 0x85ebca6b) ^ (b >>> 13);
  }
  return `${project}/${data.length}-${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}

/** Snímky pozemku a obrázky na nábytku (atyp A6). */
const largeImages = (m: Model): string[] => [
  ...(m.site?.images ?? []).map((x) => x.data),
  ...Object.values(m.assets ?? {}).flatMap((a) => (a.kind === 'png' ? [a.data] : [])),
];

/** Text verze s odkazy místo snímků a snímky podle klíče. Úložiště bez snímků = text beze změny. */
export function splitImages(store: ArchiveStore, model: Model, text: string) {
  const images = new Map<string, string>();
  if (store.images)
    for (const data of largeImages(model)) {
      if (!data) continue;
      const key = keyOf(model.project.id, data);
      const short = text.split(JSON.stringify(data)).join(JSON.stringify(PREFIX + key));
      if (short === text) continue;
      images.set(key, data);
      text = short;
    }
  return { text, images };
}

/** Zapíše snímky, které v úložišti ještě nejsou. Volá se před zápisem verze, ta na ně odkazuje. */
export async function putImages(store: ArchiveImages, project: string, images: ReadonlyMap<string, string>) {
  if (!images.size) return;
  const have = new Set(await store.keys(project));
  for (const [key, data] of images) {
    if (have.has(key)) continue;
    await store.put(key, data);
    if ((await store.get(key)) !== data) throw new Error('snímek se po zápisu nepřečetl stejný');
  }
}

/** Vrátí snímky do textu verze. Chybějící snímek = prázdný, projekt se otevře bez něj; `lost` = kolik jich chybí. */
export async function joinImages(store: ArchiveStore, text: string, keys: readonly string[] = []) {
  let lost = 0;
  for (const key of keys) {
    const data = await store.images?.get(key).catch(() => undefined);
    if (!data) lost++;
    text = text.split(JSON.stringify(PREFIX + key)).join(JSON.stringify(data ?? ''));
  }
  return { text, lost };
}

/** Porušení pro pruh Kontrola modelu: bez hlášení by další uložení zapsalo projekt bez obrázků i do souboru. */
export const lostImages = (lost: number): readonly IntegrityIssue[] =>
  lost
    ? [
        {
          kind: 'missing-part',
          severity: 'error',
          part: 'assets',
          id: '',
          field: '',
          target: null,
          message: `V prohlížeči chybí ${lost} ${lost === 1 ? 'obrázek' : lost < 5 ? 'obrázky' : 'obrázků'} projektu (letecký snímek, mapa nebo grafika). Otevři ho ze souboru; uložením bez obrázků by zmizely i tam`,
        },
      ]
    : [];

/** Smaže snímky projektu, na které neodkazuje žádná verze. */
export async function pruneImages(store: ArchiveStore, project: string) {
  const keys = (await store.images?.keys(project)) ?? [];
  if (!keys.length) return;
  const used = new Set((await store.listVersions(project)).flatMap((v) => v.images ?? []));
  for (const key of keys) if (!used.has(key)) await store.images?.remove(key);
}
