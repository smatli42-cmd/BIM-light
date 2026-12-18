// AI scénář – posuvné dveře šatní skříně (STAV-nabytek-atyp „Posuvné dveře“, příklady 4 a 8): AI najde příkaz
// v registru slovy „posuvné dveře“, nastaví tři zrcadlová křídla a ve výpisu kování jsou kolejnice, vozíky,
// vodítka a rámy, žádné závěsy. Jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { must, start } from './scenario-helpers.ts';

const P = 'STAV-nabytek-atyp / posuvné dveře';

interface Kit {
  fittings: { name: string; kind: string; count: number }[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P} 8: command.find „posuvné dveře“ najde cabinet.setSliding`, () => {
    const newId = sequentialIds();
    const ai = new AiSession(createEmptyProject(newId, 'Byt'), { newId, stepPrefix: 'AI: ' });
    const found = ai.call('command.find', { query: 'posuvné dveře' }).data as { results: { name: string }[] };
    expect(found.results.map((r) => r.name)).toContain('cabinet.setSliding');
  });

  it(`${P} 4: tři zrcadlová křídla – kolejnice, vozíky, vodítka, rámy, žádné závěsy`, () => {
    const c = start();
    const id = must(
      c.ai.call<string[]>('cabinet.create', {
        storeyId: c.storeyId,
        point: { x: 0, y: 0 },
        ...{ width: 2400, height: 2400, depth: 650, plinth: 0, shelves: 4, doors: 2 },
      })[0],
    );
    c.ai.call('cabinet.setSliding', { cabinetId: id, sliding: { leaves: 3, fill: 'mirror' } });
    const kit = must(c.ai.call<Kit[]>('cabinet.parts', { cabinetId: id })[0]);
    const kinds = kit.fittings.map((f) => f.kind);
    expect(kinds).not.toContain('hinge');
    expect(kinds.filter((k) => k === 'track')).toHaveLength(2);
    expect(kit.fittings.find((f) => f.kind === 'roller')?.count).toBe(3);
    expect(kit.fittings.find((f) => f.kind === 'guide')?.count).toBe(3);
    expect(kit.fittings.find((f) => f.kind === 'frame')?.name).toMatch(/zrcadlo/);
    expect(kit.fittings.find((f) => f.kind === 'track')?.name).toBe(
      'Kolejnice spodní nosná 2kolejná, délka 2364 mm',
    );
  });
});
