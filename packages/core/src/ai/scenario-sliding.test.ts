// AI scénář – posuvné dveře šatní skříně (STAV-nabytek-atyp „Posuvné dveře“, příklady 4 a 8): AI najde příkaz
// v registru slovy „posuvné dveře“, nastaví tři zrcadlová křídla a ve výpisu kování jsou kolejnice, vozíky,
// vodítka a rámy, žádné závěsy; dotaz cabinet.parts vrací i pojezdy (tracks). Jen JSON voláními.
import { describe, expect, it } from 'vitest';
import { AiSession } from '../ai-session/session.ts';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import { must, start } from './scenario-helpers.ts';

const P = 'STAV-nabytek-atyp / posuvné dveře';

interface Kit {
  fittings: { name: string; kind: string; count: number }[];
  tracks: { id: string; carrier: boolean; box: { dx: number; dy: number; dz: number } }[];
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
      'Kolejnice spodní nosná 2kolejná 44 × 9 mm, délka 2364 mm',
    );
    // Pojezdy jako tělesa (posuvné dveře 9): spodní nosná kolejnice a horní vodicí profil přes otvor.
    expect(kit.tracks.map((t) => [t.id, t.carrier, t.box.dx, t.box.dz])).toEqual([
      ['track:bottom', true, 2364, 9],
      ['track:top', false, 2364, 35],
    ]);
    // Nález uživatele 2026-12-26: jiný druh čela dveře sundá jedním příkazem.
    c.ai.call('cabinet.setSpace', { cabinetId: id, path: [], front: 'door', hinge: 'top' });
    const now = must(c.ai.call<Kit[]>('cabinet.parts', { cabinetId: id })[0]);
    expect(now.tracks).toEqual([]);
    expect(now.fittings.map((f) => f.kind)).toContain('lift');
  });

  it('navrh-posuvne-dvere 4: AI přestaví dveře před korpus, nastaví mezeru, odsazení a šířku kolejnice a přečte je', () => {
    const c = start();
    const size = { width: 2400, height: 2400, depth: 650, plinth: 80, shelves: 4, doors: 2 };
    const at = { storeyId: c.storeyId, point: { x: 0, y: 0 } };
    const id = must(c.ai.call<string[]>('cabinet.create', { ...at, ...size })[0]);
    const facts = () =>
      must(c.ai.call<{ sliding: Record<string, unknown> | null }[]>('cabinet.parts', { cabinetId: id })[0])
        .sliding;
    expect(facts()).toBeNull();
    c.ai.call('cabinet.setSliding', { cabinetId: id, sliding: { system: 'front' } });
    expect(facts()).toMatchObject({ system: 'front', gap: 12, setback: 8, topRail: { width: 16.5 } });
    c.ai.call('cabinet.setSliding', {
      cabinetId: id,
      sliding: { gap: 15, setback: 10, bottomRailWidth: 50 },
    });
    expect(facts()).toMatchObject({ gap: 15, setback: 10, bottomRail: { width: 50, height: 30 } });
    c.ai.call('cabinet.setSliding', { cabinetId: id, sliding: { gap: null, bottomRailWidth: null } });
    expect(facts()).toMatchObject({ gap: 12, setback: 10, bottomRail: { width: 46 } });
  });

  it('navrh-posuvne-dvere 4: AI se z cabinet.parts dozví, že křídla narazí do vestavěné trouby', () => {
    const c = start();
    const at = { storeyId: c.storeyId, point: { x: 0, y: 0 } };
    const size = { width: 1200, height: 2200, depth: 650, plinth: 80, doors: 2 };
    const id = must(c.ai.call<string[]>('cabinet.create', { ...at, ...size })[0]);
    c.ai.call('cabinet.setSliding', { cabinetId: id, sliding: {} });
    c.ai.call('item.place', { template: 'oven', mount: { kind: 'slot', cabinetId: id, path: [] } });
    const [kit] = c.ai.call<{ sliding: { notes: string[] } | null }[]>('cabinet.parts', { cabinetId: id });
    expect(kit?.sliding?.notes.join()).toMatch(/trouba.* do posuvných dveří/);
  });
});
