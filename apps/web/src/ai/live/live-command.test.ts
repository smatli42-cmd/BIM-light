// Most naživo: obecný přístup k registru (rozšíření K0 2026-12-09). Stránka přijme command.find / command.run,
// command.run ale spustí jen jméno z registru jádra – jiné (soubory, kód, nástroje mostu) odmítne a model stojí.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { aiState } from '../ai-state.ts';
import { runLiveCall, runLiveTool } from './live-runner.ts';

const P = 'STAV-ai / Rozhodl Code (command.run) – stránka';
const hall = () => new Session(buildSample(findSample('schodiste-ai-hala') as Sample, sequentialIds()));

describe(`${P}`, () => {
  it(`${P}: command.run posune stěnu v otevřeném projektu, krok Zpět „AI: Přesunout“`, () => {
    const s = hall();
    const walls = runLiveTool(s, 'command.run', { name: 'wall.list' }).data as { id: string }[];
    const id = walls[0]?.id ?? '';
    expect(id).toBeTruthy();
    const before = s.model;
    const r = runLiveTool(s, 'command.run', {
      name: 'wall.move',
      args: { wallIds: [id], vector: { x: 0, y: 300 } },
    });
    expect(r.ok).toBe(true);
    expect(s.model).not.toBe(before);
    expect(s.editor.history.at(-1)).toBe('AI: Přesunout');
    expect(runLiveTool(s, 'history.undo', {}).ok).toBe(true);
    expect(s.model).toBe(before);
  });

  it(`${P}: jiné jméno než z registru stránka odmítne, model stojí; přímé jméno mimo sadu taky`, async () => {
    const s = hall();
    const before = s.model;
    for (const name of ['eval', 'app.reload', 'project.open', 'project.save', 'app.use', 'fs.write'])
      expect(runLiveTool(s, 'command.run', { name, args: {} }).error?.code, name).toBe('unknown-tool');
    expect(runLiveTool(s, 'wall.move', { wallIds: [], vector: { x: 0, y: 0 } }).error?.code).toBe(
      'unknown-tool',
    );
    // Nástroje rozhraní nejdou přes command.run (nejsou v registru).
    expect((await runLiveCall(s, 'command.run', { name: 'app.capture' })).error?.code).toBe('unknown-tool');
    expect(s.model).toBe(before);
    expect(s.editor.history).toEqual([]);
  });

  it(`${P}: command.find odpoví přehledem oblastí`, () => {
    const r = runLiveTool(hall(), 'command.find', {});
    expect(r.ok).toBe(true);
    expect((r.data as { areas: { area: string }[] }).areas.map((a) => a.area)).toContain('wall');
  });

  it(`${P}: při náhledu okna AI jde přes command.run jen čtení, zápis dostane busy`, () => {
    const s = hall();
    const id = (runLiveTool(s, 'command.run', { name: 'wall.list' }).data as { id: string }[])[0]?.id;
    const before = s.model;
    aiState(s).status = 'preview';
    expect(runLiveTool(s, 'command.run', { name: 'wall.list' }).ok).toBe(true);
    expect(runLiveTool(s, 'command.find', { query: 'stěna' }).ok).toBe(true);
    const move = { name: 'wall.move', args: { wallIds: [id], vector: { x: 0, y: 100 } } };
    expect(runLiveTool(s, 'command.run', move).error?.code).toBe('busy');
    expect(runLiveTool(s, 'command.run', { ...move, dryRun: true }).error?.code).toBe('busy');
    expect(runLiveTool(s, 'command.run', { args: {} }).error?.code).toBe('busy');
    expect(s.model).toBe(before);
    aiState(s).status = 'idle';
  });
});
