// Šablony polic a desky na stěnu (navrh-editor-skrine 7.2 body 1–2, E4b): skříň bez korpusu, jen z dílců
// (Rozhodl Code 7.5 / 1 – jeden mechanismus dílců), a korpus bez zad (E4a). Uchycení je kování `fittings`.
// Za přepínačem webu `e4abc` (příkaz cabinet.fromTemplate je zná vždy).
import type { CabinetTemplate } from './templates.ts';

const FLAG = 'e4abc';
const none = { kind: 'panel', shelves: 0, front: 'none' } as const;

export const SHELF_TEMPLATES: readonly CabinetTemplate[] = [
  {
    key: 'shelf-wall',
    category: 'shelving',
    name: 'Police nástěnná (konzole)',
    ...{ width: 1000, height: 18, depth: 250, plinth: 0, elevation: 1500 },
    parts: [
      {
        role: 'shelfFixed',
        name: 'police',
        orientation: 'flat',
        ...{ x: 0, y: 0, z: 0, length: 1000, width: 250, thickness: 18 },
      },
    ],
    fittings: [{ kind: 'bracket', host: 0 }],
    flag: FLAG,
    spaces: none,
  },
  {
    key: 'shelf-floating',
    category: 'shelving',
    name: 'Police plovoucí (skryté kování)',
    ...{ width: 800, height: 35, depth: 220, plinth: 0, elevation: 1500 },
    parts: [
      {
        role: 'shelfFixed',
        name: 'police plovoucí',
        orientation: 'flat',
        ...{ x: 0, y: 0, z: 0, length: 800, width: 220, thickness: 35 },
      },
    ],
    fittings: [{ kind: 'pin', host: 0 }],
    flag: FLAG,
    spaces: none,
  },
  {
    key: 'open-back',
    category: 'shelving',
    name: 'Korpus bez zad (regál)',
    ...{ width: 800, height: 1200, depth: 300, plinth: 0 },
    noBack: true,
    flag: FLAG,
    spaces: { kind: 'panel', shelves: 3, front: 'none' },
  },
  {
    key: 'wall-panel',
    category: 'shelving',
    name: 'Šatní deska na stěnu (háčky, zrcadlo)',
    ...{ width: 1000, height: 1700, depth: 268, plinth: 0, elevation: 300 },
    parts: [
      {
        role: 'panel',
        name: 'obkladová deska',
        orientation: 'front',
        ...{ x: 0, y: 250, z: 0, length: 1000, width: 1700, thickness: 18 },
      },
      {
        role: 'mirror',
        name: 'zrcadlo',
        orientation: 'front',
        ...{ x: 560, y: 246, z: 250, length: 380, width: 1050, thickness: 4 },
      },
      {
        role: 'shelfFixed',
        name: 'polička',
        orientation: 'flat',
        ...{ x: 0, y: 0, z: 1520, length: 1000, width: 250, thickness: 18 },
      },
    ],
    fittings: [
      { kind: 'hook', host: 0, count: 3, spacing: 140, x: 80, z: 1300 },
      { kind: 'mirrorClip', host: 1, count: 4 },
      { kind: 'bracket', host: 2 },
    ],
    flag: FLAG,
    spaces: none,
  },
];
