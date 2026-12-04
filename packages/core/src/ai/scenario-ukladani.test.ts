// AI scénář – kolo 9 oprav z revize (2026-12-04): import balíčku zobrazení uloženého starší verzí programu
// (revize 35-1) a opakovaný import v režimu „ponechat obě“ (revize 35-2). Balíčky jsou vzorové soubory
// uložené tehdejším programem (persistence/vzory/).
import { describe, expect, it } from 'vitest';
import p16 from '../persistence/vzory/zobrazeni-p16.json?raw';
import p62 from '../persistence/vzory/zobrazeni-p62.json?raw';
import { start } from './scenario-helpers.ts';

interface Info {
  styles: { id: string; name: string }[];
}
interface Integrity {
  ok: boolean;
  errors: number;
}

describe('AI scénář: balíček zobrazení ze starší verze programu (kolo 9)', () => {
  it('revize 35-1, 35-2: starý balíček „nahradit“, týž balíček dvakrát „ponechat obě“', () => {
    const c = start();
    const styles = () => c.ai.call<Info>('project.info').styles.map((s) => s.name);
    const before = styles();
    // Balíček z verze 16 neobsahuje Elektro ani střechy; „nahradit“ přepíše jen to, co v balíčku je.
    c.ai.call('display.import', { json: p16, mode: 'replace' });
    expect(styles()).toEqual(before);
    c.ai.call('display.import', { json: p62, mode: 'keep-both' });
    c.ai.call('display.import', { json: p62, mode: 'keep-both' });
    const names = styles();
    expect(names).toContain('Projekt (2)');
    expect(names).toContain('Projekt (3)');
    expect(new Set(names).size).toBe(names.length);
    expect(c.ai.call<Integrity>('model.integrity')).toMatchObject({ ok: true, errors: 0 });
  });
});
