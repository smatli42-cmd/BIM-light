import { expect, it } from 'vitest';
import { countedMarks } from './AssemblyWorktops.tsx';

it('fronta Označení po druzích: hláška editoru sestavy vypíše stejné kusy jednou s počtem', () => {
  expect(countedMarks(['A04.1', 'A04.2', 'A04.1'])).toBe('A04.1 (2×), A04.2');
  expect(countedMarks(['A04.1'])).toBe('A04.1');
});
