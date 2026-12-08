// Okno AI K6b: obrázek kresby zpět AI, samooprava, odolnost (výjimka nástroje, chyba API uprostřed rozhovoru,
// změna projektu před Potvrdit), kola. Náhrada API – žádné klíče, žádná síť.
import Anthropic from '@anthropic-ai/sdk';
import type { BetaToolUseBlock } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { buildSample, findSample, sequentialIds, type AiSession, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Session } from '../session/session.ts';
import { askAi, confirmAi } from './ai-actions.ts';
import type { AiSend } from './ai-client.ts';
import { ToolRunner } from './ai-exec.ts';
import { fakeSend, type FakeTurn } from './ai-fake.ts';
import { aiState } from './ai-state.ts';
import { MAX_PX, pngSize } from './svg-png.ts';

const P = 'navrh-schodiste-ai-2 část 6 / K6b';

const hall = () => new Session(buildSample(findSample('schodiste-ai-hala') as Sample, sequentialIds()));
const text = (s: Session) =>
  aiState(s)
    .lines.map((l) => l.text)
    .join('\n');

const FOOT = [
  {
    kind: 'flight',
    left: [
      { x: 0, y: 300 },
      { x: 0, y: 4900 },
    ],
    right: [
      { x: 1000, y: 300 },
      { x: 1000, y: 4900 },
    ],
  },
];
const create = (s: Session): FakeTurn => ({
  tools: [{ name: 'stair_create', input: { storeyId: s.storeyId, footprint: FOOT } }],
});
const render: FakeTurn = {
  tools: [{ name: 'drawing_render', input: { stairId: 'STAIR_ID', kind: 'plan' } }],
};

/** AI si nechá nakreslit právě vytvořené schodiště (id z náhledu kopie). */
const renderOf = (s: Session): FakeTurn => {
  const ids = Object.keys(aiState(s).ai?.model.stairs ?? {});
  return { tools: [{ name: 'drawing_render', input: { stairId: ids[0], kind: 'plan' } }] };
};

describe(`${P}: obrázek kresby zpět AI (B2 bod 4)`, () => {
  it(`${P}: drawing.render jde AI jako obrázek PNG s popisem (AI si výsledek prohlédne)`, async () => {
    const s = hall();
    const sizes: number[][] = [];
    const toPng = async (_svg: string, w: number, h: number) => {
      sizes.push([w, h]);
      return 'bmFocmFkYQ==';
    };
    await askAi(s, 'udělej schodiště', { send: fakeSend([create(s), { text: 'Hotovo.' }]), toPng });
    const send = fakeSend([renderOf(s), { text: 'Na obrázku je vše v pořádku.' }]);
    await askAi(s, 'zkontroluj ho na obrázku', { send, toPng });
    const result = JSON.stringify(send.requests[1]?.messages.at(-1));
    expect(result).toMatch(/"type":"image"/);
    expect(result).toMatch(/"media_type":"image\/png"/);
    expect(result).toMatch(/caption/);
    expect(sizes).toHaveLength(1);
  });

  it(`${P}: když převod selže, dostane AI aspoň popis kresby, ne chybu`, async () => {
    const s = hall();
    const fail = () => Promise.reject(new Error('canvas'));
    await askAi(s, 'udělej schodiště', { send: fakeSend([create(s), { text: 'Hotovo.' }]), toPng: fail });
    const send = fakeSend([renderOf(s), { text: 'ok' }]);
    await askAi(s, 'nakresli', { send, toPng: fail });
    const result = JSON.stringify(send.requests[1]?.messages.at(-1));
    expect(result).not.toMatch(/"is_error":true/);
    expect(result).toMatch(/jen popis/);
  });

  it(`${P}: velikost obrázku – poměr stran zachovaný, delší strana nejvýš ${MAX_PX} px`, () => {
    expect(pngSize(1200, 800)).toEqual({ w: 1200, h: 800 });
    expect(pngSize(4000, 2000)).toEqual({ w: MAX_PX, h: MAX_PX / 2 });
    expect(pngSize(0, 0)).toEqual({ w: 1, h: 1 });
  });
});

describe(`${P}: odolnost (kontrola K6a)`, () => {
  it(`${P}: výjimka nástroje jde AI zpět jako chyba – každé volání má výsledek`, async () => {
    const broken = {
      call: () => {
        throw new Error('vnitřní chyba');
      },
    } as unknown as AiSession;
    const runner = new ToolRunner(
      broken,
      [{ name: 'stair.check', description: '', inputSchema: {}, readOnly: true }],
      null,
    );
    const block = { type: 'tool_use', id: 't1', name: 'stair_check', input: {} } as BetaToolUseBlock;
    const r = await runner.run(block);
    expect(r).toMatchObject({ tool_use_id: 't1', is_error: true });
    expect(JSON.stringify(r.content)).toMatch(/vnitřní chyba/);
  });

  it(`${P}: po chybě API se další zpráva spojí s nezodpovězenou – žádné dvě zprávy uživatele za sebou`, async () => {
    const s = hall();
    const net: AiSend = async () => {
      throw new Anthropic.APIConnectionError({ message: 'fetch failed' });
    };
    await askAi(s, 'první', { send: net });
    const send = fakeSend([{ text: 'ok' }]);
    await askAi(s, 'druhá', { send });
    const msgs = send.requests[0]?.messages ?? [];
    expect(msgs).toHaveLength(1);
    expect(JSON.stringify(msgs[0])).toMatch(/první[\s\S]*druhá/);
  });

  it(`${P}: projekt změněný během návrhu – Potvrdit zapíše nad současný stav a řekne to`, async () => {
    const s = hall();
    await askAi(s, 'schodiště', { send: fakeSend([create(s), { text: 'Hotovo.' }]) });
    s.editor.execute('storey.update', { storeyId: s.storeyId, name: 'Přízemí' });
    confirmAi(s);
    expect(Object.keys(s.model.stairs)).toHaveLength(1);
    expect(s.model.storeys[s.storeyId]?.name).toBe('Přízemí');
    expect(text(s)).toMatch(/během návrhu změnil/);
  });

  it(`${P}: výjimka příkazu při Potvrdit – hláška v okně, projekt beze změny (kontrola K6b)`, async () => {
    const s = hall();
    await askAi(s, 'schodiště', { send: fakeSend([create(s), { text: 'Hotovo.' }]) });
    const base = s.model;
    s.editor.execute = () => {
      throw new Error('vnitřní chyba');
    };
    confirmAi(s);
    expect(s.model).toBe(base);
    expect(text(s)).toMatch(/chyba programu \(vnitřní chyba\)/);
    expect(aiState(s).status).toBe('preview');
  });

  it(`${P}: po chybě API v dalším kole (výsledky nástrojů) jde nová zpráva hned za ně`, async () => {
    const s = hall();
    let n = 0;
    const base = fakeSend([create(s)]);
    const flaky: AiSend = async (req, signal) => {
      if (++n === 2) throw new Anthropic.APIConnectionError({ message: 'fetch failed' });
      return base(req, signal);
    };
    await askAi(s, 'první', { send: flaky });
    const send = fakeSend([{ text: 'ok' }]);
    await askAi(s, 'druhá', { send });
    const roles = send.requests[0]?.messages.map((m) => m.role);
    expect(roles).toEqual(['user', 'assistant', 'user', 'user']);
  });

  it(`${P}: okno ví, které kolo běží (kolo n / strop)`, async () => {
    const s = hall();
    const seen: number[] = [];
    const base = fakeSend([render, render, { text: 'Hotovo.' }]);
    const send: AiSend = async (req, signal) => (seen.push(aiState(s).round), base(req, signal));
    await askAi(s, 'kresli', { send });
    expect(seen).toEqual([1, 2, 3]);
  });
});
