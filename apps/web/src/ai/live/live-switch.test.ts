// Uživatel během práce AI přes most otevře jiný projekt (revize 2026-12-24 RD-68): zápis se neprovede potichu
// v něm, AI se to dozví a rozpracovaná dávka se v původním projektu vrátí.
import {
  buildSample,
  findSample,
  loadProjectText,
  sequentialIds,
  serializeProject,
  type Model,
  type ProjectArchive,
  type Sample,
} from '@bim-light/core';
import { afterEach, describe, expect, it } from 'vitest';
import { editLock } from '../../session/edit-lock.ts';
import { Session } from '../../session/session.ts';
import { FakeSocket } from './live-fake-socket.ts';
import { liveReload } from './live-reload.ts';
import { connectAi, disconnectAi, setLiveSession, setLiveSocketFactory } from './live-link.ts';

const R = 'revize 2026-12-24 RD-68';
const hall = () => new Session(buildSample(findSample('schodiste-ai-hala') as Sample, sequentialIds()));
const STOREY = { name: 'storey.create', args: { name: '9.NP', elevation: 30000, height: 3000 } };

setLiveSocketFactory((url) => new FakeSocket(url) as unknown as WebSocket);

/** Připojený most nad projektem A; `call` pošle volání a vrátí odpověď. */
async function connected() {
  const a = hall();
  FakeSocket.bridges.add(17321);
  await connectAi(a);
  const bridge = FakeSocket.last as FakeSocket;
  let id = 0;
  const call = (tool: string, args: Record<string, unknown> = {}) => {
    bridge.receive({ type: 'call', id: ++id, tool, args });
    return bridge.sent.map((t) => JSON.parse(t)).find((m) => m.type === 'reply' && m.id === id);
  };
  return { a, call };
}

afterEach(async () => {
  disconnectAi();
  await new Promise((r) => setTimeout(r, 0));
  FakeSocket.bridges.clear();
});

describe(`${R}: jiný projekt během práce AI`, () => {
  it(`${R}: zápis do nově otevřeného projektu se odmítá, dokud si AI nepřečte, kde je`, async () => {
    const { a, call } = await connected();
    expect(call('command.run', STOREY).ok).toBe(true);
    const b = hall();
    const before = b.model;
    setLiveSession(b);
    for (const tool of ['command.run', 'command.run'])
      expect(call(tool, STOREY)).toMatchObject({ ok: false, error: { code: 'project-changed' } });
    expect(call('ai.batch', { action: 'begin', label: 'Dál' }).error.code).toBe('project-changed');
    expect(b.model).toBe(before);
    expect(call('command.run', { name: 'wall.list' }).ok).toBe(true);
    expect(call('app.state').ok).toBe(true);
    expect(call('command.run', STOREY).ok).toBe(true);
    expect(Object.keys(b.model.storeys)).toHaveLength(Object.keys(a.model.storeys).length);
  });

  it(`${R}: dávka otevřená při výběru souboru se v původním projektu vrátí i se zámkem`, async () => {
    const { a, call } = await connected();
    const before = a.model;
    call('ai.batch', { action: 'begin', label: 'Patro' });
    call('command.run', STOREY);
    expect(a.model).not.toBe(before);
    const b = hall();
    setLiveSession(b);
    expect(a.model.storeys).toEqual(before.storeys);
    expect(editLock(a)).toBeNull();
    expect(call('ai.batch', { action: 'commit' }).error.message).toContain('„Patro“');
    expect(call('project.summary').ok).toBe(true);
    expect(call('command.run', STOREY).ok).toBe(true);
  });

  it(`${R}: AI, která v původním projektu nic nedělala, zapisuje do otevřeného hned`, async () => {
    const { call } = await connected();
    setLiveSession(hall());
    expect(call('command.run', STOREY).ok).toBe(true);
  });

  it(`${R}: po načtení souboru, který uložila AI, se zápis neodmítne`, async () => {
    const { a, call } = await connected();
    call('command.run', STOREY);
    const args = { fileName: 'x.bim', text: serializeProject(a.model), projectId: a.model.project.id };
    const deps = {
      confirm: () => true,
      open: (model: Model) => {
        const n = new Session(model);
        setLiveSession(n);
        return n;
      },
      load: loadProjectText,
      archive: { save: () => Promise.resolve({ ok: true }) } as unknown as ProjectArchive,
    };
    expect(await liveReload(a, args, deps)).toMatchObject({ ok: true });
    expect(call('command.run', { ...STOREY, args: { ...STOREY.args, elevation: 40000 } }).ok).toBe(true);
  });
});
