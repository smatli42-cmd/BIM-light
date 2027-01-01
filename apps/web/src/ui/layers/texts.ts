// Texty panelu Vrstvy: názvy stavů a obsah bublin (docs/maketa-panel-hladin.md, pravidla 2, 3, 13 a 15).
import type { Layer, LayerMode, LayerRowState } from '@bim-light/core';
import { slovo } from '../../session/sada-okna.ts';

export const MODES: readonly LayerMode[] = ['normal', 'halftone', 'hidden'];

export const MODE_LABEL: Readonly<Record<LayerMode, string>> = {
  normal: 'Normální',
  halftone: 'Šedá',
  hidden: 'Skrytá',
};

/** Bublina: hlavní řádek a pod ním drobně, co udělá klik. */
export interface Tip {
  readonly text: string;
  readonly small?: string;
}

const FULL: Readonly<Record<LayerMode, string>> = {
  ...MODE_LABEL,
  halftone: 'Šedá – barva prolnutá s bílou, pero zůstane',
};

/** „1 podkategorie skrytá“, „2 podkategorie šedé“, „5 podkategorií skrytých“. */
function kidsText(n: number, mode: LayerMode): string {
  const form = n === 1 ? 0 : n < 5 ? 1 : 2;
  const adj: Record<LayerMode, readonly [string, string, string]> = {
    normal: ['normální', 'normální', 'normálních'],
    halftone: ['šedá', 'šedé', 'šedých'],
    hidden: ['skrytá', 'skryté', 'skrytých'],
  };
  return `${n} ${form === 2 ? 'podkategorií' : 'podkategorie'} ${adj[mode][form]}`;
}

/** Bublina ikony stavu na řádku vrstvy. */
export function stateTip(mode: LayerMode, st: LayerRowState, readOnly: boolean): Tip {
  if (mode !== st.mode)
    return readOnly
      ? { text: FULL[mode] }
      : { text: FULL[mode], small: 'klik přepne, tažením dolů víc vrstev' };
  const by = st.hiddenBy ?? st.greyBy;
  const unify = st.uniform || readOnly ? {} : { small: 'druhý klik sjednotí podkategorie' };
  if (by)
    return {
      text: `${st.hiddenBy ? 'Skrytá' : 'Šedá'} kvůli ${by.name}`,
      small: `vlastní stav: ${MODE_LABEL[st.mode]}`,
    };
  const mixed = MODES.flatMap((m) => (st.mixed[m] ? [kidsText(st.mixed[m], m)] : []));
  return { text: [mixed.length ? MODE_LABEL[mode] : FULL[mode], ...mixed].join(' · '), ...unify };
}

/** Bublina zámku. */
export function lockTip(st: LayerRowState, readOnly: boolean): Tip {
  if (st.lockedBy) return { text: `Zamčená kvůli ${st.lockedBy.name}`, small: 'odemkni nadřazenou vrstvu' };
  if (st.locked) return readOnly ? { text: 'Zamčená' } : { text: 'Zamčená', small: 'klik odemkne' };
  return readOnly
    ? { text: 'Odemčená' }
    : { text: 'Odemčená', small: 'klik zamkne – vrstvu nejde vybrat ani upravit' };
}

/** Celý název a počet prvků (úzký panel počty schová, pravidlo 13). */
export function nameTip(l: Layer, count: number | undefined): Tip {
  if (count === undefined) return { text: l.name };
  const word = count === 1 ? 'prvek' : count > 1 && count < 5 ? 'prvky' : 'prvků';
  return { text: `${l.name} · ${count} ${word}` };
}

export const LOCAL_TIP: Tip = {
  text: slovo(
    'Upraveno jen v tomto pohledu – klik vrátí podle stylu',
    'Upraveno jen v tomto pohledu – klik vrátí podle sady',
  ),
};
