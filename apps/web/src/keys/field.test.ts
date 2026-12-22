import { describe, expect, it } from 'vitest';
import { fieldKeepsKey } from './field.ts';

const key = (tagName: string, type: string, k: string, ctrlKey = true) =>
  fieldKeepsKey({ target: { tagName, type }, key: k, ctrlKey, metaKey: false });

describe('pravidla-interakce / Zpět: Ctrl+Z a pole info boxu', () => {
  it('pravidla-interakce / Zpět: ze zaškrtávátka jde Ctrl+Z i Ctrl+Y do programu', () => {
    for (const k of ['z', 'Z', 'y']) expect(key('INPUT', 'checkbox', k)).toBe(false);
    expect(key('INPUT', 'radio', 'z')).toBe(false);
  });

  it('pravidla-interakce / Zpět: textové a číselné pole si Ctrl+Z nechá, zaškrtávátko ostatní klávesy', () => {
    expect(key('INPUT', 'text', 'z')).toBe(true);
    expect(key('INPUT', 'number', 'z')).toBe(true);
    expect(key('TEXTAREA', '', 'z')).toBe(true);
    expect(key('INPUT', 'checkbox', 'Delete', false)).toBe(true);
    expect(key('CANVAS', '', 'z')).toBe(false);
  });
});
