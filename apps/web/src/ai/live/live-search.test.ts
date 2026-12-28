// Trpělivost hledání mostu (fronta DS2-6, pád CI #455 a #467): Chromium nová spojení WebSocket zdržuje (náhodně
// až 5 s, po neúspěšném hledání všechna), takže most, který poslouchá, se s limitem 2 s nenašel; a port mostu se
// otevírá až na požádání AI, takže uživatel může kliknout dřív. Falešné hodiny, žádná síť.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { FakeSocket } from './live-fake-socket.ts';
import { connectAi, disconnectAi, liveLink, setLiveSocketFactory } from './live-link.ts';
import { ROUND_MS, SEARCH_MS } from './live-probe.ts';

const P = 'fronta-nalezu / DS2-6';
/** Projekt a všechny hlášky, které za test zazněly (hlášky na obrazovce samy mizí). */
function hall() {
  const s = new Session(buildSample(findSample('schodiste-ai-hala') as Sample, sequentialIds()));
  const spy = vi.spyOn(s, 'toast');
  return { s, said: () => spy.mock.calls.map(([text]) => text) };
}
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const NOT_FOUND = expect.stringContaining('Most k AI nenalezen');
setLiveSocketFactory((url) => new FakeSocket(url) as unknown as WebSocket);

beforeEach(() => void vi.useFakeTimers());

afterEach(async () => {
  disconnectAi();
  await wait(2 * SEARCH_MS);
  vi.useRealTimers();
  FakeSocket.bridges.clear();
  FakeSocket.byPort.clear();
  FakeSocket.silent.clear();
  FakeSocket.who.clear();
});

describe(P, () => {
  it(`${P}: most začne poslouchat až za 3 s – hledání se samo opakuje a připojí`, async () => {
    const { s, said } = hall();
    void connectAi(s);
    await wait(3000);
    expect(liveLink.status).toBe('searching');
    FakeSocket.bridges.add(17335);
    await wait(2000);
    expect(liveLink).toMatchObject({ status: 'on', port: 17335 });
    expect(said()).not.toContainEqual(NOT_FOUND);
  });

  it(`${P}: spojení zdržené prohlížečem o 5 s se nezahodí – žádné další kliknutí není potřeba`, async () => {
    const { s } = hall();
    FakeSocket.silent.add(17335);
    void connectAi(s);
    await wait(5000);
    expect(liveLink.status).toBe('searching');
    const late = FakeSocket.byPort.get(17335) as FakeSocket;
    expect(late.closed).toBe(false);
    late.onopen?.();
    await wait(ROUND_MS);
    expect(liveLink).toMatchObject({ status: 'on', port: 17335 });
  });

  it(`fronta DS2-7: odpověděl jen nevolající most – čeká se na volající, který prohlížeč zdržel o 5 s`, async () => {
    const { s } = hall();
    FakeSocket.bridges.add(17321);
    FakeSocket.silent.add(17335);
    void connectAi(s);
    await wait(5000);
    expect(liveLink.status).toBe('searching');
    const late = FakeSocket.byPort.get(17335) as FakeSocket;
    FakeSocket.who.set(17335, { calling: true });
    late.onopen?.();
    await wait(ROUND_MS);
    expect(liveLink).toMatchObject({ status: 'on', port: 17335 });
  });

  it(`fronta DS2-7: nikdo nevolá – stránka se připojí k jedinému mostu nejpozději po ${ROUND_MS} ms`, async () => {
    const { s } = hall();
    FakeSocket.bridges.add(17321);
    FakeSocket.silent.add(17335);
    void connectAi(s);
    await wait(ROUND_MS + 100);
    expect(liveLink).toMatchObject({ status: 'on', port: 17321 });
  });

  it(`${P}: bez mostu se „nenalezen“ ohlásí jednou, až po vyčerpání pokusů`, async () => {
    const { s, said } = hall();
    void connectAi(s);
    await wait(SEARCH_MS / 2);
    expect(liveLink.status).toBe('searching');
    expect(said()).toEqual([]);
    await wait(2 * SEARCH_MS);
    expect(liveLink.status).toBe('off');
    expect(said()).toEqual([NOT_FOUND]);
  });

  it(`${P}: Zrušit během hledání hledání ukončí – pozdější most se nepřipojí a nic se nehlásí`, async () => {
    const { s, said } = hall();
    void connectAi(s);
    await wait(1000);
    disconnectAi();
    expect(liveLink.status).toBe('off');
    FakeSocket.bridges.add(17321);
    await wait(2 * SEARCH_MS);
    expect(liveLink.status).toBe('off');
    expect(said()).toEqual([]);
  });

  it(`${P}: Zrušit a znovu Připojit – staré hledání do nového nezasáhne`, async () => {
    const { s, said } = hall();
    void connectAi(s);
    await wait(1000);
    disconnectAi();
    void connectAi(s);
    FakeSocket.bridges.add(17322);
    await wait(2 * SEARCH_MS);
    expect(liveLink).toMatchObject({ status: 'on', port: 17322 });
    expect(said()).toEqual([expect.stringContaining('AI připojena')]);
  });
});
