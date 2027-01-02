// Cíle kót za přepínačem koty-v-rezu (střecha za řezem, kaslík, konce šikmin): bez něj je myš nenabídne.
import { flag } from '../../flags.ts';

export const freshDims = (): boolean => flag('koty-v-rezu');

export const offered = (t: { readonly fresh?: true }): boolean => !t.fresh || freshDims();
