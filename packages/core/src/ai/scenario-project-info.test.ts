// AI scénář Informace o projektu (návrh výkresových listů 3.9, etapa V1): „Vyplň údaje projektu: rodinný dům
// Lipová, DSP, investor Pavla Vzorová, vypracoval J. Novák – a přidej pole Číslo smlouvy.“ AI zjistí klíče polí
// z project.info, vyplní je jedním voláním, přidá vlastní pole a kancelářský standard uloží a načte jinde.
import { describe, expect, it } from 'vitest';
import { start } from './scenario-helpers.ts';

interface Field {
  key: string;
  label: string;
  kind: string;
  value: string;
  custom?: boolean;
}
interface Info {
  name: string;
  info: { key: string; label: string; fields: Field[] }[];
}

const field = (i: Info, label: string) => i.info.flatMap((g) => g.fields).find((f) => f.label === label);

describe('AI scénář: informace o projektu (výkresy V1)', () => {
  it('navrh-vykresove-listy / 3.9: AI najde klíče polí, vyplní je jedním voláním, přidá pole a přenese standard', () => {
    const a = start();
    const before = a.ai.call<Info>('project.info');
    // project.info dál vrací přehled (podlaží, typy stěn…) a navíc skupiny polí.
    expect(before).toMatchObject({ storeys: expect.any(Array), wallTypes: expect.any(Array) });
    const key = (label: string) => field(before, label)?.key ?? '';
    expect(field(before, 'Stupeň dokumentace')?.kind).toBe('stage');

    a.ai.call('project.setInfo', {
      values: {
        [key('Název projektu')]: 'Rodinný dům Lipová',
        [key('Stupeň dokumentace')]: 'DSP',
        [key('Investor / stavebník')]: 'Pavla Vzorová',
        [key('Vypracoval')]: 'J. Novák',
        [key('Kancelář')]: 'Ateliér Vzor',
      },
    });
    const [contract] = a.ai.call<string[]>('project.addInfoField', { label: 'Číslo smlouvy', value: 'S-12' });

    const after = a.ai.call<Info>('project.info');
    expect(after.name).toBe('Rodinný dům Lipová');
    expect(field(after, 'Vypracoval')?.value).toBe('J. Novák');
    expect(field(after, 'Číslo smlouvy')).toMatchObject({ key: contract, value: 'S-12', custom: true });

    // Kancelářský standard: uložit (dotaz) a načíst v jiném projektu (příkaz) – jen kancelář a projektanti.
    const standard = a.ai.call<object>('project.infoStandard');
    const b = start();
    b.ai.call('project.applyInfoStandard', { standard });
    const other = b.ai.call<Info>('project.info');
    expect(field(other, 'Kancelář')?.value).toBe('Ateliér Vzor');
    expect(field(other, 'Vypracoval')?.value).toBe('J. Novák');
    expect(field(other, 'Investor / stavebník')?.value).toBe('');
  });
});
