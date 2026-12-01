// Uložení a načtení projektu jako JSON (základy 9, 13; rozhodnutí 17).
// Načtení projde migracemi podle SCHEMA_VERSION. Ruční uložení navíc vytvoří datovanou verzi.
import { projectV24toV25 } from '../style/migrate-v8.ts';
import { projectV15toV16 } from '../composition/migrate-v15.ts';
import { SCHEMA_VERSION, type Model } from '../model/types.ts';
import { projectV1toV2 } from '../hatch/migrate-v1.ts';
import { projectV2toV3 } from '../wall-type/migrate-v2.ts';
import { projectV3toV4 } from '../junction/migrate-v3.ts';
import { projectV4toV5 } from '../wall-height/migrate-v4.ts';
import { projectV5toV6 } from '../hatch/migrate-v2.ts';
import { projectV6toV7 } from '../opening/migrate-v6.ts';
import { projectV7toV8 } from '../dimension/migrate-v7.ts';
import { projectV8toV9 } from '../wall/migrate-v8.ts';
import { projectV9toV10 } from '../view/migrate-v9.ts';
import { projectV10toV11 } from '../style/migrate-v3.ts';
import { projectV11toV12 } from '../view/migrate-v11.ts';
import { projectV12toV13 } from '../wall-props/migrate-v12.ts';
import { projectV13toV14 } from '../schedule/migrate-v13.ts';
import { projectV14toV15 } from '../tag/migrate-v14.ts';
import { projectV16toV17 } from '../slab/migrate-v16.ts';
import { projectV17toV18 } from '../style/migrate-v5.ts';
import { projectV18toV19 } from '../slab-opening/migrate-v18.ts';
import { projectV19toV20 } from '../style/migrate-v6.ts';
import { projectV20toV21 } from '../view-3d/migrate-v20.ts';
import { projectV21toV22 } from '../schedule/migrate-v21.ts';
import { projectV22toV23, projectV23toV24 } from '../room/migrate-v22.ts';
import { projectV25toV26 } from '../view-3d/migrate-v25.ts';
import { projectV26toV27 } from '../covering/migrate-v26.ts';
import { projectV27toV28 } from '../covering/migrate-v27.ts';
import { projectV28toV29 } from '../slab/migrate-v28.ts';
import { projectV29toV30 } from '../opening/migrate-v29.ts';
import { projectV30toV31 } from '../section/migrate-v30.ts';
import { projectV31toV32 } from '../section/migrate-v31.ts';
import { projectV32toV33 } from '../level-dim/migrate-v32.ts';
import { projectV33toV34 } from '../level-dim/migrate-v33.ts';
import { projectV34toV35 } from '../level-dim/migrate-v34.ts';
import { projectV35toV36 } from '../section-dim/migrate-v35.ts';
import { projectV36toV37 } from '../electro/project.ts';
import { projectV37toV38 } from '../electro/migrate-v37.ts';
import { projectV38toV39 } from '../composition-tag/migrate-v38.ts';
import { projectV39toV40, projectV40toV41 } from '../composition-tag/migrate-v39.ts';
import { projectV41toV42 } from '../roof/project.ts';
import { projectV62toV63 } from '../slab-roof/library.ts';
import { projectV63toV64 } from '../drafting/migrate-v63.ts';
import { projectV64toV65 } from '../roof-overhang/library.ts';
import { projectV65toV66 } from '../wall/migrate-v65.ts';
import { projectV42toV43 } from '../section/migrate-v42.ts';
import { projectV43toV44 } from '../join-priority/migrate-v43.ts';
import { projectV44toV45 } from '../electro/migrate-v44.ts';
import { projectV45toV46 } from '../level-dim/migrate-v45.ts';
import { projectV46toV47 } from '../beam/project.ts';
import { projectV47toV48 } from '../roof-frame/project.ts';
import { projectV48toV49 } from '../group/project.ts';
import { projectV49toV50 } from '../junction/migrate-v49.ts';
import { projectV50toV51 } from '../beam/migrate-v50.ts';
import { projectV51toV52 } from '../window/migrate-v51.ts';
import { projectV52toV53 } from '../window/migrate-v52.ts';
import { projectV53toV54 } from '../beam/migrate-v53.ts';
import { projectV54toV55 } from '../style/migrate-v9.ts';
import { projectV55toV56 } from '../style/migrate-v10.ts';
import { projectV56toV57 } from '../style/migrate-v11.ts';
import { projectV57toV58 } from '../schedule/cut-list.ts';
import { projectV59toV60 } from '../room/migrate-v59.ts';
import { projectV58toV59, projectV60toV61, projectV61toV62 } from '../dormer/project.ts';
import { migrate, type Migrations } from './migrate.ts';
import type { Platform } from './platform.ts';

export const PROJECT_FORMAT = 'bim-light-project';
export const PROJECT_EXTENSION = '.bim';

/**
 * Migrace projektu: klíč = verze, ze které se převádí. 1 → 2: šrafy jako knihovna (základ 34);
 * 2 → 3: prodloužení vrstev typu stěny (plán stěn Z1); 3 → 4: „nespojovat“ u napojení (Z2);
 * 4 → 5: vršek „podlaží + N“ a horní profil stěny (Z3); 5 → 6: měřítko šraf a odvozené šrafy;
 * 6 → 7: otvory a rovina řezu pohledu (Z4); 10 → 11: konce stěn a značka osy v grafice (Z6);
 * 11 → 12: filtr rekonstrukce pohledu; 12 → 13: vlastnosti typů stěn (Z7);
 * 13 → 14: značky typů a výkazy (Z8); 14 → 15: značky typu stěn v půdorysu (Z8);
 * 15 → 16: skladby; 16 → 17: typy desek (D1); 17 → 18: barva povrchu ve 3D v grafice;
 * 18 → 19: otvory v deskách (D3); 19 → 20: sytá žlutá povrchu bouraných ve 3D;
 * 20 → 21: průhlednost povrchu ve 3D a 3D pohledy; 21 → 22: výkaz desek;
 * 22 → 23: místnosti; 23 → 24: kategorie místností;
 * 24 → 25: velikosti razítka místnosti; 25 → 26: vzhled 3D pohledu (projekce, režim, slunce, řez, mřížka);
 * 26 → 27: úpravy povrchů a výkaz povrchů; 27 → 28: výkaz dlaždic (spárořez);
 * 28 → 29: vazba obrysu desky (místnost / stěny); 29 → 30: podlaha v otvoru (floorSplit);
 * 30 → 31: řezy a pohledy (fasády), šrafa materiálu desek v řezu;
 * 31 → 32: zalomený řez (body čáry), vzdálená oblast, styly řezu, skupina anotací Řezy a pohledy;
 * 32 → 33: výškové kóty v řezech (ČSN 01 3420), velikost praporku na papíře;
 * 33 → 34: výškové kóty v půdorysu; 34 → 35: skupina anotací Výškové kóty (ve všech stylech), text kóty;
 * 35 → 36: délkové kóty v řezech; 36 → 37: elektro (skupiny, knihovna typů, prvky, sada Elektro);
 * 37 → 38: elektro podle legendy uživatele (skupina Stínění, knihovna verze 2).
 * 41 → 42: střechy (typy střech, skladby a materiály z knihovny);
 * 42 → 43: automatické pohledy 1–4 kolem budovy, názvy pohledů jen světová strana („Jižní“);
 * 43 → 44: priority spojování jako tabulka úrovní (materiál → úroveň místo čísla 0–999);
 * 44 → 45: vlastní odstíny elektro skupin Data a Řízení; 45 → 46: výškové kóty ve skupinách stylů;
 * 46 → 47: trámy krovu (typy trámů, dřevo C24, vrstva Krov); 47 → 48: generátory krovu;
 * 48 → 49: skupiny prvků a typy skupin; 50 → 51: tvar průřezu typu trámu, ocel S235 a ocelové profily;
 * 51 → 52: typy oken a dveří a Výpis oken a dveří; 52 → 53: kování oken a dveří;
 * 53 → 54: pásek krovu zadaný výškou napojení na sloupek od podlahy (footHeight místo arm);
 * 54 → 55: číslo kóty 1 mm nad kótovací čarou (zobrazení 9 → 10);
 * 55 → 56: nastavení kót ve stylech (zobrazení 10 → 11); 56 → 57: písmo výkresu stylu (zobrazení 11 → 12);
 * 57 → 58: Kusovník krovu a Řezivo po průřezech (výchozí výkazy); 62 → 63: typ Strop podkroví;
 * 63 → 64: 2D kresba (drafts); 64 → 65: přesah a podbití střech; 65 → 66: lichoběžníková stěna.
 */
export const PROJECT_MIGRATIONS: Migrations = {
  1: projectV1toV2,
  2: projectV2toV3,
  3: projectV3toV4,
  4: projectV4toV5,
  5: projectV5toV6,
  6: projectV6toV7,
  7: projectV7toV8,
  8: projectV8toV9,
  9: projectV9toV10,
  10: projectV10toV11,
  11: projectV11toV12,
  12: projectV12toV13,
  13: projectV13toV14,
  14: projectV14toV15,
  15: projectV15toV16,
  16: projectV16toV17,
  17: projectV17toV18,
  18: projectV18toV19,
  19: projectV19toV20,
  20: projectV20toV21,
  21: projectV21toV22,
  22: projectV22toV23,
  23: projectV23toV24,
  24: projectV24toV25,
  25: projectV25toV26,
  26: projectV26toV27,
  27: projectV27toV28,
  28: projectV28toV29,
  29: projectV29toV30,
  30: projectV30toV31,
  31: projectV31toV32,
  32: projectV32toV33,
  33: projectV33toV34,
  34: projectV34toV35,
  35: projectV35toV36,
  36: projectV36toV37,
  37: projectV37toV38,
  38: projectV38toV39,
  39: projectV39toV40,
  40: projectV40toV41,
  41: projectV41toV42,
  42: projectV42toV43,
  43: projectV43toV44,
  44: projectV44toV45,
  45: projectV45toV46,
  46: projectV46toV47,
  47: projectV47toV48,
  48: projectV48toV49,
  49: projectV49toV50,
  50: projectV50toV51,
  51: projectV51toV52,
  52: projectV52toV53,
  53: projectV53toV54,
  54: projectV54toV55,
  55: projectV55toV56,
  56: projectV56toV57,
  57: projectV57toV58,
  58: projectV58toV59,
  59: projectV59toV60,
  60: projectV60toV61,
  61: projectV61toV62,
  62: projectV62toV63,
  63: projectV63toV64,
  64: projectV64toV65,
  65: projectV65toV66,
};

export function serializeProject(model: Model): string {
  return JSON.stringify({ format: PROJECT_FORMAT, ...model });
}

export type LoadResult =
  | { readonly ok: true; readonly model: Model; readonly migratedFrom?: number }
  | { readonly ok: false; readonly error: string };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Kontrola tvaru po migraci (sekce 17a): bez ní se výsledek nepoužije. */
function shapeProblem(m: Record<string, unknown>): string | null {
  const project = m['project'];
  if (!isRecord(project) || typeof project['id'] !== 'string' || typeof project['name'] !== 'string')
    return 'chybí údaje projektu';
  for (const part of ['buildings', 'storeys', 'elements', 'views', 'wallTypes'])
    if (part in m && !isRecord(m[part])) return `poškozená část „${part}“`;
  if (!isRecord(m['views']) || Object.keys(m['views']).length === 0) return 'projekt nemá žádný pohled';
  return null;
}

export function parseProject(text: string, migrations: Migrations = PROJECT_MIGRATIONS): LoadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Soubor není platný JSON' };
  }
  if (
    typeof raw !== 'object' ||
    raw === null ||
    (raw as Record<string, unknown>)['format'] !== PROJECT_FORMAT
  ) {
    return { ok: false, error: 'Soubor není projekt BIM-light' };
  }
  const { format: _format, ...body } = raw as Record<string, unknown>;
  let result: ReturnType<typeof migrate>;
  try {
    // Migrace běží nad kopií z JSON.parse: původní text (soubor, verze v úložišti) se nemění.
    result = migrate(body, SCHEMA_VERSION, migrations);
  } catch (e) {
    return {
      ok: false,
      error: `Převod na novou verzi selhal (${e instanceof Error ? e.message : String(e)})`,
    };
  }
  if (!result.ok) return { ok: false, error: result.error };
  const problem = shapeProblem(result.data);
  if (problem) return { ok: false, error: `Soubor je poškozený (${problem})` };
  const from = result.applied[0];
  const model = result.data as unknown as Model;
  return from === undefined ? { ok: true, model } : { ok: true, model, migratedFrom: from };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Název datované verze, např. „Projekt_2026-11-21_0915.bim“ (jako v AutoCADu). */
export function versionedFileName(baseName: string, date: Date): string {
  const d = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${baseName}_${d}_${pad(date.getHours())}${pad(date.getMinutes())}${PROJECT_EXTENSION}`;
}

/** Ruční uložení: hlavní soubor + datovaná verze ve složce verzí. */
export async function saveProject(
  platform: Platform,
  model: Model,
  target: { dir: string; baseName: string; versionsDir?: string },
): Promise<{ main: string; version: string }> {
  const text = serializeProject(model);
  const main = `${target.dir}/${target.baseName}${PROJECT_EXTENSION}`;
  const version = `${target.versionsDir ?? target.dir}/${versionedFileName(target.baseName, platform.now())}`;
  await platform.writeTextAtomic(main, text);
  await platform.writeTextAtomic(version, text);
  return { main, version };
}

export async function openProject(platform: Platform, path: string): Promise<LoadResult> {
  return parseProject(await platform.readText(path));
}
