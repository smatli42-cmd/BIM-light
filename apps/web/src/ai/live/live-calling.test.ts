// Výběr mostu „okno, které volá“ (navrh-most-nazivo část 2, výběr mostu; připomínka uživatele 2026-12-09: čtyři
// tlačítka se stejnou složkou nejdou rozlišit): most, v jehož okně AI zavolala app_list, pošle welcome › calling.
// Stránka ho dá první, při jediném volajícím se připojí rovnou; během otevřené nabídky stačí nové welcome.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { FakeSocket } from './live-fake-socket.ts';
import { connectAi, disconnectAi, liveLink, setLiveSocketFactory } from './live-link.ts';
import { AFTER_FOUND_MS, probe, probeAll } from './live-probe.ts';

const P = 'navrh-most-nazivo / výběr mostu';
const hall = () => new Session(buildSample(findSample('schodiste-ai-hala') as Sample, sequentialIds()));
const tick = () => new Promise((r) => setTimeout(r, 0));
setLiveSocketFactory((url) => new FakeSocket(url) as unknown as WebSocket);

afterEach(async () => {
  disconnectAi();
  await tick();
  FakeSocket.bridges.clear();
  FakeSocket.who.clear();
  FakeSocket.byPort.clear();
  FakeSocket.silent.clear();
});

const welcome = (port: number, calling: boolean) => ({
  type: 'welcome',
  protocol: 1,
  client: 'claude-code',
  port,
  folder: 'BIM-light',
  calling,
});

describe(P, () => {
  it(`${P}: jediný volající most = připojení rovnou bez výběru, ostatní spojení se zavřou`, async () => {
    const s = hall();
    FakeSocket.bridges.add(17321).add(17322).add(17323);
    FakeSocket.who.set(17322, { folder: 'BIM-light', calling: true });
    await connectAi(s);
    expect(liveLink).toMatchObject({ status: 'on', port: 17322, folder: 'BIM-light' });
    expect(s.toasts.at(-1)?.text).toBe('AI připojena (Claude Code · BIM-light).');
    await tick();
    expect(FakeSocket.byPort.get(17321)?.closed).toBe(true);
    expect(FakeSocket.byPort.get(17322)?.closed).toBe(false);
  });

  it(`${P}: dva volající = výběr, volající první; žádný volající = výběr jako dřív`, async () => {
    const s = hall();
    FakeSocket.bridges.add(17321).add(17322).add(17323);
    FakeSocket.who.set(17322, { calling: true }).set(17323, { calling: true });
    await connectAi(s);
    expect(liveLink.status).toBe('choose');
    expect(liveLink.found.map((f) => [f.port, !!f.calling])).toEqual([
      [17322, true],
      [17323, true],
      [17321, false],
    ]);
    disconnectAi();
    FakeSocket.who.clear();
    await connectAi(s);
    expect(liveLink.found.map((f) => f.port)).toEqual([17321, 17322, 17323]);
  });

  it(`${P}: otevřená nabídka – most začne volat (nové welcome) a stránka se k němu připojí sama`, async () => {
    const s = hall();
    FakeSocket.bridges.add(17321).add(17324);
    await connectAi(s);
    expect(liveLink.status).toBe('choose');
    FakeSocket.byPort.get(17324)?.receive(welcome(17324, true));
    expect(liveLink).toMatchObject({ status: 'on', port: 17324 });
  });

  it(`${P}: most z otevřené nabídky skončí – zmizí z ní; poslední zbylý zůstane k výběru`, async () => {
    const s = hall();
    FakeSocket.bridges.add(17321).add(17322);
    await connectAi(s);
    FakeSocket.byPort.get(17321)?.close();
    await tick();
    expect(liveLink).toMatchObject({ status: 'choose' });
    expect(liveLink.found.map((f) => f.port)).toEqual([17322]);
    FakeSocket.byPort.get(17322)?.close();
    await tick();
    expect(liveLink.status).toBe('off');
  });

  it(`${P}: most začne volat ještě během hledání ostatních portů – „volá vás“ se neztratí (kontrola rozdílu)`, async () => {
    const s = hall();
    FakeSocket.bridges.add(17323);
    const found = await probe(s, 17323);
    expect(found?.calling).toBeUndefined();
    FakeSocket.byPort.get(17323)?.receive(welcome(17323, true));
    expect(found?.calling).toBe(true);
    found?.socket.close();
  });

  it(`${P} / 20 portů: stránka najde most na portu 17335 (most dalšího okna nad pěti starými porty)`, async () => {
    const s = hall();
    FakeSocket.bridges.add(17335);
    await connectAi(s);
    expect(liveLink).toMatchObject({ status: 'on', port: 17335 });
  });

  it(`${P} / 20 portů: mlčící zavřené porty hledání nezdrží – konec krátce po volajícím mostu`, async () => {
    vi.useFakeTimers();
    try {
      const ports = Array.from({ length: 20 }, (_, i) => 17321 + i);
      FakeSocket.bridges.add(17321).add(17340);
      FakeSocket.who.set(17340, { calling: true });
      for (const p of ports.slice(1, 19)) FakeSocket.silent.add(p);
      let found: number[] | null = null;
      void probeAll(hall(), ports).then((f) => (found = f.map((x) => x.port)));
      await vi.advanceTimersByTimeAsync(AFTER_FOUND_MS);
      expect(found).toEqual([17321, 17340]);
    } finally {
      vi.useRealTimers();
    }
  });

  it(`${P} / 20 portů: nevolající most hledání nezkrátí – volající most odpoví později a nechybí`, async () => {
    vi.useFakeTimers();
    try {
      const ports = [17321, 17335];
      FakeSocket.bridges.add(17321);
      FakeSocket.silent.add(17335); // odpoví „pod zátěží“ až za 1 s
      let found: number[] | null = null;
      void probeAll(hall(), ports).then((f) => (found = f.map((x) => x.port)));
      await vi.advanceTimersByTimeAsync(1000);
      expect(found).toBeNull();
      const late = FakeSocket.byPort.get(17335) as FakeSocket;
      late.onopen?.();
      late.receive({ type: 'welcome', protocol: 1, client: 'claude-code', port: 17335, calling: true });
      await vi.advanceTimersByTimeAsync(AFTER_FOUND_MS);
      expect(found).toEqual([17321, 17335]);
    } finally {
      vi.useRealTimers();
    }
  });
});
