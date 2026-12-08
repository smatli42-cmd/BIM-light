// Vzor pro obrázky voleb typu (požadavek uživatele 2026-12-09): ukázka z receptu (samples/), postavená jednou,
// do které se vloží upravovaný typ, materiály, pravidla a nastavení zobrazení projektu. Nic se neukládá –
// obrázek kreslí kopie vzoru stejným jádrem jako výkres (základ 4).
import { sequentialIds } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { RailingType } from '../railing/types.ts';
import { buildSample } from '../samples/build.ts';
import { findSample } from '../samples/index.ts';
import type { Stair, StairType } from '../stair/types.ts';

/** Vzor s rovným schodištěm s mezipodestou (scenes-schodiste-obrazky.ts). */
export const PICTURE_SAMPLE = 'schodiste-obrazky-typu';
/** Vzor s vřetenovým schodištěm (díl Prut – vřeteno). */
export const PICTURE_SAMPLE_SPIRAL = 'schodiste-vretenove';

/** Id vzoru mají jiný první bajt než projekty (sequentialIds(0)) – sloučení materiálů a pravidel nekoliduje. */
const ID_PREFIX = 0xa7;
const samples = new Map<string, Model>();

export function pictureSample(key: string): Model {
  let m = samples.get(key);
  if (!m) {
    const sample = findSample(key);
    if (!sample) throw new Error(`Obrázek volby: ukázka ${key} neexistuje`);
    samples.set(key, (m = buildSample(sample, sequentialIds(ID_PREFIX))));
  }
  return m;
}

/** První schodiště vzoru. */
export function sampleStair(m: Model): Stair {
  const s = Object.values(m.stairs ?? {})[0];
  if (!s) throw new Error('Obrázek volby: vzor nemá schodiště');
  return s;
}

/** Styl, kterým obrázek kreslí: styl prvního pohledu projektu, jinak první styl. */
export function pictureStyleId(project: Model): string {
  const v = Object.values(project.views)[0];
  const id = v && project.display.styles[v.styleId] ? v.styleId : Object.keys(project.display.styles)[0];
  if (!id) throw new Error('Obrázek volby: projekt nemá žádný styl');
  return id;
}

/**
 * Vzor s typy, materiály a pravidly projektu (typ schodiště nebo zábradlí místo vzorového). Nastavení zobrazení
 * projektu se vloží až při kresbě (render.ts) – příkazy vzoru (řez) hledají styly vzoru.
 */
export function sampleWith(
  key: string,
  project: Model,
  t: { stair?: StairType; railing?: RailingType },
): Model {
  const m = pictureSample(key);
  const s = sampleStair(m);
  const stairTypes = t.stair ? { ...m.stairTypes, [s.typeId]: { ...t.stair, id: s.typeId } } : m.stairTypes;
  const railing = Object.values(m.railings ?? {})[0];
  const railingTypes =
    t.railing && railing
      ? { ...m.railingTypes, [railing.typeId]: { ...t.railing, id: railing.typeId } }
      : m.railingTypes;
  return {
    ...m,
    materials: { ...m.materials, ...project.materials },
    stairRules: { ...m.stairRules, ...project.stairRules },
    railingRules: { ...m.railingRules, ...project.railingRules },
    beamTypes: { ...m.beamTypes, ...project.beamTypes },
    stairTypes,
    railingTypes,
  };
}
