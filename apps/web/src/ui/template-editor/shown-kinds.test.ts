import { describe, expect, it } from 'vitest';
import { shownKinds } from './texts.ts';

describe('Nabídka Tvar dílu', () => {
  it('STAV-calouneni 4: druh vybraného dílu je v nabídce vždy, i když ho přepínač schovává', () => {
    const keys = (own?: string) => shownKinds(own).map((k) => k.key);
    expect(keys('cushion')).toContain('cushion');
    expect(keys('cushion').filter((k) => k !== 'cushion')).toEqual(keys().filter((k) => k !== 'cushion'));
  });
});
