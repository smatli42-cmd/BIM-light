// Otevření ukázky: adresa ?ukazka=klíč (odkaz jde poslat ve zprávě) a nový start aplikace. Model ukázky
// postaví jádro příkazy (buildSample); prohlížeč jen přečte adresu.
import { buildSample, createGlobalId, findSample, type Model } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

const PARAM = 'ukazka';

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

/** Otevře ukázku (null = prázdný projekt); s neuloženými změnami se nejdřív zeptá. */
export function openSample(s: Session, key: string | null) {
  if (s.editor.canUndo && !window.confirm('Rozpracovaný projekt se zahodí. Pokračovat?')) return;
  const url = new URL(window.location.href);
  if (key) url.searchParams.set(PARAM, key);
  else url.searchParams.delete(PARAM);
  url.hash = '';
  window.location.assign(url.toString());
}
