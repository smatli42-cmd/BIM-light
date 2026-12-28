// Ikona nástroje Značka 2D: strom místo židle, kterou má i Předmět (R8, za přepínačem `rozhrani-drobnosti`).
import { flag } from '../../flags.ts';
import type { IconName } from './paths.ts';

export const symbolIcon = (): IconName => (flag('rozhrani-drobnosti') ? 'symbol-2d' : 'item');
