// Otevření ukázky: adresa ?ukazka=klíč (odkaz jde poslat ve zprávě) a nový start aplikace. Model ukázky
// postaví jádro příkazy (buildSample); prohlížeč jen přečte adresu.
import { buildSample, createGlobalId, findSample, type Model } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { setLayout, setWindowView } from '../../session/windows.ts';
import { leaveProject } from '../project/leave.ts';

export const SAMPLE_PARAM = 'ukazka';
const PARAM = SAMPLE_PARAM;

export interface SampleFromUrl {
  /** Klíč z adresy (i když se ukázka neotevřela). */
  key?: string;
  model?: Model;
  /** Hláška, proč se ukázka neotevřela (otevře se prázdný projekt). */
  problem?: string;
}

/** Ukázka z adresy stránky. Neznámá nebo při stavbě selhaná ukázka nezasekne start (základ 35): hláška
 *  a prázdný projekt. `find` a `build` jdou v testu podstrčit. */
export function sampleFromUrl(search: string, find = findSample, build = buildSample): SampleFromUrl {
  const key = new URLSearchParams(search).get(PARAM) ?? undefined;
  if (!key) return {};
  const sample = find(key);
  if (!sample) return { key, problem: `Ukázka „${key}“ neexistuje, otevřel se prázdný projekt.` };
  try {
    return { key, model: build(sample, () => createGlobalId()) };
  } catch (e) {
    console.error(`[ukázka ${key}]`, e);
    const why = e instanceof Error ? e.message : String(e);
    return { key, problem: `Ukázku „${key}“ se nepodařilo postavit (${why}), otevřel se prázdný projekt.` };
  }
}

/** Ukázka s dvěma okny: vedle pracovního okna otevře uložený pohled, který si recept řekl. */
export function openBeside(s: Session, key: string) {
  const name = findSample(key)?.beside;
  const v = name && Object.values(s.model.views).find((x) => x.saved && x.name === name);
  if (!v) return;
  setLayout(s, 2);
  setWindowView(s, 1, v.id);
}

/** Otevře ukázku (null = prázdný projekt). Rozpracovaný projekt se nejdřív uloží do prohlížeče (zůstane
 *  v Posledních projektech); když to nejde, zeptá se. */
export async function openSample(s: Session, key: string | null) {
  if (!(await leaveProject(s))) return;
  const url = new URL(window.location.href);
  if (key) url.searchParams.set(PARAM, key);
  else url.searchParams.delete(PARAM);
  url.hash = '';
  window.location.assign(url.toString());
}
