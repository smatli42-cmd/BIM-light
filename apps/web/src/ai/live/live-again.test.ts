// Opakované připojení AI bez zásahu uživatele (pokyn 2026-12-28, STAV-ai / připojení samo). Falešné hodiny
// a spojení, žádná síť; dvě záložky a skutečný most ověřuje e2e most-samo.spec.ts.
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import {
  AGAIN_HIDDEN_MS,
  AGAIN_MS,
  AGAIN_REST_MS,
  baseFolder,
  setPortCheck,
  stopAgain,
} from './live-again.ts';
import { FakeSocket } from './live-fake-socket.ts';
import {
  connectAi,
  disconnectAi,
  isWaitingForAi,
  liveLink,
  setLiveSession,
  setLiveSocketFactory,
  stopWaitingForAi,
  watchLive,
} from './live-link.ts';

const P = 'STAV-ai / připojení samo';
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const project = (prefix = 'a') => {
  let n = 0;
  return new Session(
    buildSample(
      findSample('schodiste-ai-hala') as Sample,
      prefix ? () => `${prefix}${++n}` : sequentialIds(),
    ),
  );
};
let asked: number[] = [];

/** Úložiště a viditelnost záložky (testy běží v Node bez prohlížeče). */
const stored = new Map<string, string>();
const memory = {
  getItem: (k: string) => stored.get(k) ?? null,
  setItem: (k: string, v: string) => void stored.set(k, v),
  removeItem: (k: string) => void stored.delete(k),
  key: (i: number) => [...stored.keys()][i] ?? null,
  get length() {
    return stored.size;
  },
};
const tab = Object.assign(new EventTarget(), {
  hidden: false,
  documentElement: { style: { setProperty: () => {} } },
});

/** Most na portu: složka okna a jestli volá. */
function bridge(port: number, folder?: string, calling = true) {
  FakeSocket.bridges.add(port);
  FakeSocket.who.set(port, { ...(folder ? { folder } : {}), calling });
}
/** Most skončil: spojení se zavře a na portu nikdo neposlouchá. */
function quit(port: number) {
  FakeSocket.bridges.delete(port);
  FakeSocket.byPort.get(port)?.close();
}
/** Uživatel klikl Připojit AI u mostu na portu 17321 a okno AI pak skončilo. */
async function connectedOnce(folder?: string) {
  const s = project();
  const spy = vi.spyOn(s, 'toast');
  setLiveSession(s);
  watchLive();
  bridge(17321, folder);
  void connectAi(s);
  await wait(7000);
  expect(liveLink).toMatchObject({ status: 'on', port: 17321 });
  quit(17321);
  await wait(1);
  expect(liveLink.status).toBe('off');
  spy.mockClear();
  asked = [];
  return { s, said: () => spy.mock.calls.map(([t]) => t) };
}

beforeEach(() => {
  vi.useFakeTimers();
  stored.clear();
  tab.hidden = false;
  vi.stubGlobal('localStorage', memory);
  vi.stubGlobal('document', tab);
  setLiveSocketFactory((url) => new FakeSocket(url) as unknown as WebSocket);
  setPortCheck((p) => (asked.push(p), Promise.resolve(FakeSocket.bridges.has(p))));
});

afterEach(async () => {
  stopAgain();
  disconnectAi();
  await wait(1);
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  FakeSocket.bridges.clear();
  FakeSocket.byPort.clear();
  FakeSocket.who.clear();
});

describe(P, () => {
  it(`${P}: most skončil a nové okno stejné složky volá – stránka se připojí sama, i na jiném portu`, async () => {
    await connectedOnce('BIM-light – pult');
    bridge(17321, 'BIM-light – okna');
    await wait(AGAIN_MS + 1000);
    expect(liveLink).toMatchObject({ status: 'on', port: 17321, folder: 'BIM-light – okna' });
    quit(17321);
    await wait(1);
    bridge(17338, 'BIM-light');
    // Naposledy použitý port a pár dalších: všechny se vystřídají dřív, než most po 2 min přestane volat.
    await wait(110_000);
    expect(liveLink).toMatchObject({ status: 'on', port: 17338 });
  });

  it(`${P}: po novém načtení stránky se připojí tentýž projekt, jiný ne`, async () => {
    const { s } = await connectedOnce('BIM-light');
    stopAgain();
    bridge(17321, 'BIM-light');
    setLiveSession(project('b'));
    watchLive();
    await wait(3 * AGAIN_MS);
    expect(liveLink.status).toBe('off');
    expect(asked).toEqual([]);
    setLiveSession(s);
    await wait(2000);
    expect(liveLink.status).toBe('on');
  });

  it(`${P}: Nový / Otevřít v připojené stránce – povolení platí pro projekt, který je teď otevřený`, async () => {
    const s = project();
    setLiveSession(s);
    watchLive();
    bridge(17321, 'BIM-light');
    void connectAi(s);
    await wait(7000);
    const other = project('b');
    setLiveSession(other);
    quit(17321);
    await wait(1);
    expect([isWaitingForAi(s), isWaitingForAi(other)]).toEqual([false, true]);
  });

  it(`${P}: Odpojit opakování vypne, dokud uživatel znovu nepřipojí`, async () => {
    const { s } = await connectedOnce('BIM-light');
    bridge(17321, 'BIM-light');
    await wait(AGAIN_MS + 1000);
    disconnectAi();
    expect(isWaitingForAi(s)).toBe(false);
    asked = [];
    await wait(5 * AGAIN_MS);
    expect(liveLink.status).toBe('off');
    expect(asked).toEqual([]);
    void connectAi(s);
    await wait(7000);
    quit(17321);
    await wait(1);
    expect(isWaitingForAi(s)).toBe(true);
  });

  it(`${P}: Soubor › Nepřipojovat AI samo zruší čekání`, async () => {
    const { s } = await connectedOnce('BIM-light');
    expect(isWaitingForAi(s)).toBe(true);
    stopWaitingForAi(s);
    bridge(17321, 'BIM-light');
    await wait(5 * AGAIN_MS);
    expect(liveLink.status).toBe('off');
  });

  for (const [what, folder, calling] of [
    ['cizí složka', 'jiny-projekt', true],
    ['most bez složky', undefined, true],
    ['most, který nevolá', 'BIM-light', false],
  ] as const)
    it(`${P}: ${what} se sama nepřipojí a nic nehlásí`, async () => {
      const { said } = await connectedOnce('BIM-light');
      bridge(17321, folder, calling);
      await wait(5 * AGAIN_MS);
      expect(liveLink.status).toBe('off');
      expect(FakeSocket.byPort.get(17321)?.closed).toBe(true);
      expect(said()).toEqual([]);
    });

  it(`${P}: most bez složky se nepamatuje`, async () => {
    const { s } = await connectedOnce(undefined);
    expect(isWaitingForAi(s)).toBe(false);
  });

  it(`${P}: volá víc shodných oken – nepřipojí se k žádnému, nic nenabídne; po konci jednoho se připojí`, async () => {
    const { said } = await connectedOnce('BIM-light');
    bridge(17321, 'BIM-light');
    bridge(17336, 'BIM-light – jiná práce');
    await wait(3 * AGAIN_MS);
    expect(liveLink.status).toBe('off');
    expect(said()).toEqual([]);
    quit(17336);
    await wait(AGAIN_REST_MS + AGAIN_MS);
    expect(liveLink).toMatchObject({ status: 'on', port: 17321 });
  });

  it(`${P}: šetrně – 4 porty za 10 s, na skryté záložce za 30 s; návrat na záložku zkusí hned`, async () => {
    await connectedOnce('BIM-light');
    await wait(1000);
    expect(asked).toHaveLength(4);
    expect(asked[0]).toBe(17321);
    await wait(AGAIN_MS);
    expect(asked).toHaveLength(8);
    tab.hidden = true;
    await wait(AGAIN_MS);
    asked = [];
    await wait(AGAIN_HIDDEN_MS - 1000);
    expect(asked).toEqual([]);
    tab.hidden = false;
    tab.dispatchEvent(new Event('visibilitychange'));
    await wait(1000);
    expect(asked).toHaveLength(4);
  });

  it(`${P}: ruční Připojit AI během čekání hledá hned a na všech portech`, async () => {
    const { s } = await connectedOnce('BIM-light');
    bridge(17340, 'jiny-projekt');
    void connectAi(s);
    await wait(100);
    expect(liveLink).toMatchObject({ status: 'on', port: 17340 });
  });

  /** Odpovědi portů zdržené o 2 s (zavřený port na Windows): pokus trvá, uživatel mezitím něco udělá. */
  const slow = () =>
    setPortCheck(async (p) => {
      if (p !== 17321) await new Promise((r) => setTimeout(r, 2000));
      return FakeSocket.bridges.has(p);
    });

  it(`${P}: most skončí během ověřování – stránka nezůstane „připojená“ k mrtvému spojení`, async () => {
    for (const after of [500, 2500]) {
      const { said } = await connectedOnce('BIM-light');
      slow();
      bridge(17321, 'BIM-light');
      await wait(1000 + after);
      expect(FakeSocket.byPort.get(17321)?.closed).toBe(false);
      quit(17321);
      await wait(6000);
      expect(liveLink.status).toBe('off');
      expect(said()).toEqual([]);
      bridge(17321, 'BIM-light');
      await wait(2 * AGAIN_MS);
      expect(liveLink.status).toBe('on');
      disconnectAi();
      await wait(1);
    }
  });

  it(`${P}: Nepřipojovat, jiný projekt nebo Zrušit během pokusu – nic se nepřipojí a spojení se zavře`, async () => {
    const acts = [
      (s: Session) => stopWaitingForAi(s),
      () => setLiveSession(project('jiny')),
      (s: Session) => {
        void connectAi(s);
        disconnectAi();
      },
    ];
    for (const act of acts) {
      const { s } = await connectedOnce('BIM-light');
      slow();
      bridge(17321, 'BIM-light');
      await wait(1500);
      const trying = FakeSocket.byPort.get(17321);
      act(s);
      await wait(5 * AGAIN_MS);
      expect(liveLink.status).toBe('off');
      expect(trying?.closed).toBe(true);
    }
  });

  it(`${P}: ruční připojení během pokusu platí, pokus ho nepřebije`, async () => {
    const { s } = await connectedOnce('BIM-light');
    slow();
    bridge(17321, 'BIM-light');
    await wait(1500);
    const trying = FakeSocket.byPort.get(17321);
    void connectAi(s);
    await wait(9000);
    expect(liveLink.status).toBe('on');
    expect(trying?.closed).toBe(true);
    expect(FakeSocket.byPort.get(17321)?.closed).toBe(false);
  });

  it(`${P}: popis práce za pomlčkou se do složky nepočítá`, () => {
    expect(['BIM-light', 'BIM-light – pult recepce', '', undefined].map(baseFolder)).toEqual([
      'BIM-light',
      'BIM-light',
      '',
      '',
    ]);
  });
});
