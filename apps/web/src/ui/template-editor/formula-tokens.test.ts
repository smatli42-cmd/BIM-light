import { describe, expect, it } from 'vitest';
import { formulaTokens, insertKey, suggestions } from './formula-tokens.ts';

const T = 'maketa-editor-sablon 3 / pole míry';
const KEYS = ['šířka', 'hloubka', 'noha', 'z_police'];

describe(T, () => {
  it(`${T}: míry ve vzorci jsou štítky, funkce a čísla text`, () => {
    expect(formulaTokens('max(šířka, 20) - 2*noha', KEYS).map((t) => [t.kind, t.text])).toEqual([
      ...[
        ['text', 'max('],
        ['key', 'šířka'],
        ['text', ', 20) - 2*'],
        ['key', 'noha'],
      ],
    ]);
  });
  it(`${T}: neznámá míra je podtržená`, () => {
    expect(formulaTokens('šířkaa - 2', KEYS, { start: 0, end: 6 })[0]).toEqual({
      text: 'šířkaa',
      kind: 'bad',
    });
  });
  it(`${T}: rozepsané jméno nabízí míry i bez diakritiky`, () => {
    expect(suggestions('hloubka - 2*no', 14, KEYS)).toEqual(['noha']);
    expect(suggestions('sir', 3, KEYS)).toEqual(['šířka']);
    expect(suggestions('noha', 4, KEYS)).toEqual([]);
  });
  it(`${T}: vložení míry nahradí rozepsané slovo, klik na kótu ho nechá`, () => {
    expect(insertKey('hloubka - 2*no', 14, 'noha')).toEqual({ text: 'hloubka - 2*noha', caret: 16 });
    expect(insertKey('30 + ', 5, 'noha', true)).toEqual({ text: '30 + noha', caret: 9 });
  });
});
