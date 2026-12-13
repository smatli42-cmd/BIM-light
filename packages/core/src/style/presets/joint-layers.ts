// Styl dává spárořezu a povrchovým šrafám jen výchozí stav vrstvy ve své kombinaci (pokyn uživatele 13. 12.:
// „Normální = vidím“; Revit V/G šablona pohledu, Archicad kombinace vrstev). Dřívější skryté vypínače stylu
// se převedou do kombinace: Studie (hrubá podrobnost) a styly s `tileJoints: false` mají Šrafy › Spárořez
// Skrytá, styly s vypnutými položkami „Povrchová šrafa“ (Elektro) mají Šrafy › Povrchové šrafy Skrytá.
// Uživatel pak v panelu Vrstvy vidí, proč spáry nejsou, a jedním klikem je zapne.
import type { Id } from '../../ids/index.ts';
import type { DisplaySettings, LayerCombination, Style } from '../types.ts';
import { HATCH_LAYER_KEYS, treeLayerId } from './layer-tree.ts';

const PATTERN_ITEMS = ['wall.surfacePattern', 'slab.surfacePattern', 'roof.surfacePattern'];

/** Kreslil styl podle dřívějšího pravidla spárořez? (tileJoints, jinak střední a jemná podrobnost). */
export const styleJointsDefault = (s: Pick<Style, 'tileJoints' | 'detail'>): boolean =>
  s.tileJoints ?? s.detail !== 'coarse';

const patternsOff = (s: Style) => PATTERN_ITEMS.every((k) => s.items?.[k as never]?.visible === false);

function hideIn(c: LayerCombination, id: Id): LayerCombination {
  if (c.states[id]) return c;
  return { ...c, states: { ...c.states, [id]: { visible: false, locked: false } } };
}

/** Převede výchozí spárořez a povrchové šrafy stylů do jejich kombinací; `tileJoints` ze stylů zmizí. */
export function withJointLayers(d: DisplaySettings): DisplaySettings {
  const joints = treeLayerId(HATCH_LAYER_KEYS.finish);
  const surface = treeLayerId(HATCH_LAYER_KEYS.surface);
  const combos = { ...d.layerCombinations };
  const styles: Record<Id, Style> = {};
  for (const s of Object.values(d.styles)) {
    const c = combos[s.layerCombinationId];
    if (c && d.layers[joints] && !styleJointsDefault(s)) combos[c.id] = hideIn(combos[c.id] ?? c, joints);
    if (c && d.layers[surface] && patternsOff(s)) combos[c.id] = hideIn(combos[c.id] ?? c, surface);
    const { tileJoints: _old, ...rest } = s;
    styles[s.id] = rest;
  }
  return { ...d, styles, layerCombinations: combos };
}

interface OldView3d {
  readonly tileJoints?: boolean;
  readonly surfacePatterns?: boolean;
  readonly local?: { readonly layerStates?: Record<Id, { visible: boolean; locked: boolean }> };
}

/** Starý 3D pohled: vypnuté `tileJoints` / `surfacePatterns` → místní stav Skrytá; zapnuté → Normální. */
export function view3dJointStates<V extends OldView3d>(v: V): Omit<V, 'tileJoints' | 'surfacePatterns'> {
  const { tileJoints, surfacePatterns, ...rest } = v;
  const states = { ...(v.local?.layerStates ?? {}) };
  const put = (key: string, on: boolean | undefined) => {
    if (on !== undefined) states[treeLayerId(key)] = { visible: on, locked: false };
  };
  put(HATCH_LAYER_KEYS.finish, tileJoints);
  put(HATCH_LAYER_KEYS.surface, surfacePatterns);
  if (tileJoints === undefined && surfacePatterns === undefined) return rest;
  return { ...rest, local: { ...v.local, layerStates: states } };
}
