// Zkušební stavby 5-10: první umyvadlo v projektu mělo označení U2, protože U1 už dostalo madlo kuchyňské linky.
import { expect, it } from 'vitest';
import { FLAT_PROFILE, ROUND_KNOB, ROUND_STIRRUP } from '../item-template/example-handles.ts';
import { TEMPLATES } from '../item/templates/index.ts';
import { TOP_FIXTURES, WALL_FIXTURES } from './kind.ts';

const N = 'zkušební stavby 5-10';

it(`${N}: označení zařizovacích předmětů nesdílí předponu s úchytkou ani s jiným předmětem`, () => {
  const own = new Set<string>([...WALL_FIXTURES, ...TOP_FIXTURES]);
  const all = Object.values(TEMPLATES);
  const used = new Set(all.filter((t) => own.has(t.id)).map((t) => t.markPrefix));
  const others = [...all.filter((t) => !own.has(t.id)), ROUND_STIRRUP, FLAT_PROFILE, ROUND_KNOB];
  expect(others.filter((t) => used.has(t.markPrefix)).map((t) => `${t.name}: ${t.markPrefix}`)).toEqual([]);
});
