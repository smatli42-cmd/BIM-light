// Most naživo ve stránce (navrh-most-nazivo část 4, RC 1–3, 6; M1): nástroje nad živým editorem, dávka = jeden
// krok Zpět, zámek ručních úprav, Přerušit, vyloučení s oknem AI, odpojení během dávky. Most zastupuje falešný
// WebSocket – žádná síť.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { aiState } from '../ai-state.ts';
import { LESSONS } from '../../lessons/catalog.ts';
import { endLesson, startLesson } from '../../lessons/runner.ts';
import type { Lesson } from '../../lessons/types.ts';
import { askAi } from '../ai-actions.ts';
import {
  chooseBridge,
  connectAi,
  connectedName,
  disconnectAi,
  interruptAi,
  liveLink,
  setLiveSession,
  setLiveSocketFactory,
} from './live-link.ts';
import { SEARCH_MS } from './live-probe.ts';
import { FakeSocket } from './live-fake-socket.ts';
import { liveBatch, runLiveTool } from './live-runner.ts';

const P = 'navrh-most-nazivo';
const hall = () => new Session(buildSample(findSample('schodiste-ai-hala') as Sample, sequentialIds()));
const preset = (s: Session) => ({
  storeyId: s.storeyId,
  shape: 'straight',
  origin: { x: 600, y: 300 },
  width: 1000,
});

setLiveSocketFactory((url) => new FakeSocket(url) as unknown as WebSocket);

afterEach(async () => {
  disconnectAi();
  await new Promise((r) => setTimeout(r, 0));
  FakeSocket.bridges.clear();
  FakeSocket.who.clear();
});

describe(`${P} / M1 – nástroje mostu nad živým editorem`, () => {
  it(`${P} / RC 1, 2: dávka = jeden krok „AI: …“, během ní zámek ručních úprav i Zpět; pohled ne`, () => {
    const s = hall();
    expect(runLiveTool(s, 'ai.batch', { action: 'begin', label: 'Schodiště do haly' }).ok).toBe(true);
    expect(runLiveTool(s, 'stair.createPreset', preset(s)).ok).toBe(true);
    expect(Object.keys(s.model.stairs)).toHaveLength(1);
    // Ruční úprava i Zpět se odmítnou, model zůstane; přepnutí pohledu jde.
    const r = s.run('storey.create', { name: '3.NP', elevation: 6000, height: 3000 });
    expect(r.ok).toBe(false);
    expect(s.undo()).toBe(false);
    expect(Object.keys(s.model.stairs)).toHaveLength(1);
    expect(s.toasts.at(-1)?.text).toMatch(/AI upravuje projekt/);
    // Ani cvičná lekce nevymění model pod dávkou.
    const practice = LESSONS.find((l) => l.practice) as Lesson;
    startLesson(s, practice);
    expect(Object.keys(s.model.stairs)).toHaveLength(1);
    expect(runLiveTool(s, 'ai.batch', { action: 'commit' }).ok).toBe(true);
    expect(s.editor.history).toEqual(['AI: Schodiště do haly']);
    // Po dávce jde ruční práce i Zpět – vrátí celou dávku.
    expect(s.undo()).toBe(true);
    expect(Object.keys(s.model.stairs)).toHaveLength(0);
  });

  it(`${P} / RC 1: zápis mimo dávku = vlastní krok „AI: …“; app.state ukáže projekt, pohled a kroky`, () => {
    const s = hall();
    expect(runLiveTool(s, 'stair.createPreset', preset(s)).ok).toBe(true);
    expect(s.editor.history.at(-1)).toMatch(/^AI: /);
    const st = runLiveTool(s, 'app.state', {}).data as Record<string, unknown>;
    expect(st).toMatchObject({ batch: null, aiWindow: 'idle', undo: s.editor.history, tool: 'select' });
    expect(st['counts']).toMatchObject({ stairs: 1 });
    expect(st['view']).toMatchObject({ mode: '2d', storey: { id: s.storeyId } });
    // Nástroje mimo sadu a souborové stránka nepřijme.
    expect(runLiveTool(s, 'wall.create', {}).error?.code).toBe('unknown-tool');
    expect(runLiveTool(s, 'project.save', {}).error?.code).toBe('unknown-tool');
  });

  it(`${P} / RC 6: Přerušit vrátí dávku, AI se to dozví při dalším zápisu`, () => {
    const s = hall();
    setLiveSession(s);
    runLiveTool(s, 'ai.batch', { action: 'begin', label: 'Pokus' });
    runLiveTool(s, 'stair.createPreset', preset(s));
    interruptAi();
    expect(Object.keys(s.model.stairs)).toHaveLength(0);
    expect(liveBatch(s)).toBeNull();
    expect(s.run('storey.create', { name: '3.NP', elevation: 6000, height: 3000 }).ok).toBe(true);
    expect(runLiveTool(s, 'ai.batch', { action: 'commit' }).error?.code).toBe('aborted');
    expect(runLiveTool(s, 'project.summary', {}).ok).toBe(true);
  });

  it(`${P} / RC 3: okno AI a most nepracují současně`, async () => {
    const s = hall();
    aiState(s).status = 'preview';
    expect(runLiveTool(s, 'stair.createPreset', preset(s)).error?.code).toBe('busy');
    expect(runLiveTool(s, 'project.summary', {}).ok).toBe(true);
    aiState(s).status = 'idle';
    runLiveTool(s, 'ai.batch', { action: 'begin', label: 'Most' });
    await askAi(s, 'udělej schodiště', { send: async () => ({}) as never });
    expect(aiState(s).lines.at(-1)?.text).toMatch(/upravuje AI přes most/);
    expect(aiState(s).status).toBe('idle');
  });
});

describe(`${P} / M1 – opravy z kontroly rozdílu`, () => {
  it(`${P} / vzorec 2: AI vrací Zpět jen své kroky „AI: …“, ruční krok uživatele ne`, () => {
    const s = hall();
    expect(s.run('storey.create', { name: '3.NP', elevation: 6000, height: 3000 }).ok).toBe(true);
    expect(runLiveTool(s, 'history.undo', {}).error?.message).toMatch(/udělal uživatel/);
    expect(Object.keys(s.model.storeys)).toHaveLength(3);
    expect(runLiveTool(s, 'stair.createPreset', preset(s)).ok).toBe(true);
    expect(runLiveTool(s, 'history.undo', {}).ok).toBe(true);
    expect(Object.keys(s.model.stairs)).toHaveLength(0);
  });

  it(`${P} / RC 2: Ukončit lekci ani konec úprav skupiny nepřepíšou historii pod dávkou`, () => {
    const s = hall();
    const practice = LESSONS.find((l) => l.practice) as Lesson;
    const own = s.model;
    startLesson(s, practice);
    // Do cvičného projektu dávka vůbec nezačne (revize 2026-12-29), konec lekce tak nemá co přepsat.
    expect(runLiveTool(s, 'ai.batch', { action: 'begin', label: 'V lekci' }).ok).toBe(false);
    endLesson(s);
    expect(s.model).toBe(own);
    // Lekce nad projektem uživatele: dávka jde a konec lekce ji nechá být.
    startLesson(s, { ...practice, practice: false });
    runLiveTool(s, 'ai.batch', { action: 'begin', label: 'V lekci' });
    runLiveTool(s, 'stair.createPreset', preset(s));
    const model = s.model;
    endLesson(s);
    expect(s.model).toBe(model);
    expect(runLiveTool(s, 'ai.batch', { action: 'rollback' }).ok).toBe(true);
    endLesson(s);
    expect(s.model).not.toBe(model);
  });

  it(`${P} / RC 6: po Odpojit se zprávy z mostu už neprovedou`, async () => {
    const s = hall();
    FakeSocket.bridges.add(17324);
    await connectAi(s);
    const bridge = FakeSocket.last as FakeSocket;
    disconnectAi();
    expect(liveLink.status).toBe('off');
    bridge.receive({ type: 'call', id: 9, tool: 'stair.createPreset', args: preset(s) });
    expect(Object.keys(s.model.stairs)).toHaveLength(0);
  });
});

describe(`${P} / M1 – spojení stránky s mostem`, () => {
  it(`${P} / část 2: Připojit AI najde most, odpojení během dávky ji vrátí (RC 6)`, async () => {
    const s = hall();
    FakeSocket.bridges.add(17323);
    await connectAi(s);
    expect(liveLink).toMatchObject({ status: 'on', client: 'claude-code', port: 17323 });
    const bridge = FakeSocket.last as FakeSocket;
    expect(JSON.parse(bridge.sent[0] ?? '')).toMatchObject({ type: 'hello', protocol: 1, busy: false });
    bridge.receive({ type: 'call', id: 1, tool: 'ai.batch', args: { action: 'begin', label: 'Most' } });
    bridge.receive({ type: 'call', id: 2, tool: 'stair.createPreset', args: preset(s) });
    // Most ví, že je projekt obsazený (app_list › busy).
    expect(bridge.sent.map((t) => JSON.parse(t))).toContainEqual(
      expect.objectContaining({ type: 'status', busy: true }),
    );
    expect(bridge.sent.map((t) => JSON.parse(t)).filter((m) => m.type === 'reply')).toMatchObject([
      { id: 1, ok: true },
      { id: 2, ok: true },
    ]);
    expect(Object.keys(s.model.stairs)).toHaveLength(1);
    bridge.close();
    await new Promise((r) => setTimeout(r, 0));
    expect(liveLink.status).toBe('off');
    expect(Object.keys(s.model.stairs)).toHaveLength(0);
    expect(s.editor.history).toEqual([]);
    expect(s.toasts.at(-1)?.text).toMatch(/vrátila/);
  });

  it(`${P} / část 4: víc mostů = výběr; žádný most = hláška`, async () => {
    const s = hall();
    // Hledání bez mostu pokusy opakuje (fronta DS2-6) – falešné hodiny ať test nečeká.
    vi.useFakeTimers();
    const empty = connectAi(s);
    await vi.advanceTimersByTimeAsync(SEARCH_MS);
    await empty;
    expect(liveLink.status).toBe('off');
    expect(s.toasts.at(-1)?.text).toMatch(/Most k AI nenalezen/);
    vi.useRealTimers();
    FakeSocket.bridges.add(17321).add(17322);
    await connectAi(s);
    expect(liveLink.status).toBe('choose');
    expect(liveLink.found.map((f) => f.port)).toEqual([17321, 17322]);
  });

  it(`${P} / část 2: výběr mostu nese složku okna a čas spuštění; pruh ukáže složku připojeného`, async () => {
    const s = hall();
    FakeSocket.bridges.add(17321).add(17322);
    FakeSocket.who.set(17322, { folder: 'prevzit-sp4', startedAt: '2026-12-09T09:42:00.000Z' });
    await connectAi(s);
    expect(liveLink.found).toEqual([
      { port: 17321, client: 'claude-code' },
      { port: 17322, client: 'claude-code', folder: 'prevzit-sp4', startedAt: '2026-12-09T09:42:00.000Z' },
    ]);
    chooseBridge(17322);
    expect(liveLink).toMatchObject({ status: 'on', port: 17322, folder: 'prevzit-sp4' });
    expect(connectedName()).toBe('Claude Code · prevzit-sp4');
    expect(s.toasts.at(-1)?.text).toBe('AI připojena (Claude Code · prevzit-sp4).');
  });

  it('nález z praxe 2026-12-31 / most: volání, na které už most nečeká, stránka nepočítá ani nezapíše', async () => {
    const s = hall();
    FakeSocket.bridges.add(17322);
    await connectAi(s);
    const bridge = FakeSocket.last as FakeSocket;
    const [late, soon] = [Date.now() - 1, Date.now() + 60_000];
    bridge.receive({ type: 'call', id: 1, tool: 'stair.createPreset', args: preset(s), until: late });
    bridge.receive({ type: 'call', id: 2, tool: 'project.summary', args: {}, until: late });
    expect(Object.keys(s.model.stairs)).toHaveLength(0);
    // Totéž za rozpracovaným app_view: zameškané volání se přeskočí, další jde dál.
    bridge.receive({ type: 'call', id: 3, tool: 'app.view', args: { zoomTo: 'all' }, until: soon });
    bridge.receive({ type: 'call', id: 4, tool: 'stair.createPreset', args: preset(s), until: late });
    bridge.receive({ type: 'call', id: 5, tool: 'stair.createPreset', args: preset(s), until: soon });
    await vi.waitFor(() => expect(Object.keys(s.model.stairs)).toHaveLength(1));
    const replies = bridge.sent.map((t) => JSON.parse(t)).filter((m) => m.type === 'reply');
    expect(replies.map((r) => r.id)).toEqual([3, 5]);
  });

  it(`${P} / M2: volání jdou v pořadí od mostu – zápis počká, až dokončí app_view (kontrola M2)`, async () => {
    const s = hall();
    FakeSocket.bridges.add(17322);
    await connectAi(s);
    const bridge = FakeSocket.last as FakeSocket;
    bridge.receive({ type: 'call', id: 1, tool: 'app.view', args: { zoomTo: 'all' } });
    bridge.receive({ type: 'call', id: 2, tool: 'stair.createPreset', args: preset(s) });
    // Zápis se ještě neprovedl – čeká za rozpracovaným app_view.
    expect(Object.keys(s.model.stairs)).toHaveLength(0);
    await vi.waitFor(() => expect(Object.keys(s.model.stairs)).toHaveLength(1));
    const replies = bridge.sent.map((t) => JSON.parse(t)).filter((m) => m.type === 'reply');
    expect(replies.map((r) => r.id)).toEqual([1, 2]);
  });
});
