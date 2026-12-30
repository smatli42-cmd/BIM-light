// Stránka Popsat slovy (návrh podhledů P11, maketa stav #ai) s náhradou API: věta → návrh → Vrátit, nebo Nechat, vždy
// jeden krok Zpět; bez klíče, s chybou a s jinou AI v běhu se projekt nemění.
import { buildSample, findSample, sequentialIds, solvedCeilings, CEILING_SENTENCE } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSend, type FakeTurn } from '../../ai/ai-fake.ts';
import { aiState } from '../../ai/ai-state.ts';
import { designCeiling, wordsForConnected } from '../../ai/ceiling-words.ts';
import { showCeiling } from '../../session/ceiling-state.ts';
import { setCeilingTab } from '../../session/ceiling-tab.ts';
import { wordsOf } from '../../session/ceiling-words.ts';
import { undoStep } from '../../session/history.ts';
import { Session } from '../../session/session.ts';
import { byId, El, fire, ids, installDom, must } from '../../testing/tiny-dom.ts';

vi.mock('../../flags.ts', async (original) => ({
  ...(await original<typeof import('../../flags.ts')>()),
  flag: () => true,
}));
installDom();
const { CeilingPanel, ceilingPanel } = await import('./CeilingPanel.tsx');
const P = 'navrh-podhledy P11';

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  });
});

const LEVELS = [
  { kind: 'band', width: 500, clearHeight: 2500, edge: 'led' },
  {
    ...{ kind: 'drop', name: 'Sníženina nad linkou', clearHeight: 2400 },
    ...{ center: { x: 1800, y: 4250 }, width: 3600, depth: 1500 },
  },
  {
    ...{ kind: 'island', name: 'Ostrůvek nad stolem', clearHeight: 2400 },
    ...{ center: { x: 1900, y: 2300 }, width: 1800, depth: 900 },
  },
];

function open() {
  const s = new Session(buildSample(must(findSample('podhledy-slovy')), sequentialIds()));
  const roomId = Object.values(s.model.rooms).find((r) => r.name.startsWith('Obývací'))?.id;
  s.run('ceiling.create', { roomId, clearHeight: 2650 });
  const one = () => must(solvedCeilings(s.model)[0]).ceiling;
  showCeiling(s, one().id);
  setCeilingTab(s, 'add');
  aiState(s).key = 'nahrada';
  const root = new El('div');
  const show = () => {
    const shown = ceilingPanel(s);
    act(() => render(shown && <CeilingPanel s={s} shown={shown} />, root as never));
  };
  const read = (n: El): string => n.data + n.childNodes.map(read).join('|');
  show();
  const click = (id: string) => (act(() => fire(byId(root, id), 'click')), show());
  const page = () => must(wordsOf(s, one()) ?? undefined);
  const compose: FakeTurn = {
    tools: [{ name: 'ceiling_compose', input: { ceilingId: one().id, levels: LEVELS, windows: 'curtain' } }],
  };
  /** `during` = co uživatel stihne, než AI odpoví. */
  const design = async (script: readonly FakeTurn[], during = () => {}) => {
    page().text = CEILING_SENTENCE;
    const send = fakeSend(script);
    const run = designCeiling(s, page(), { send });
    during();
    await run;
    show();
    return send;
  };
  click('ceiling-add-words');
  return {
    s,
    one,
    show,
    click,
    page,
    compose,
    design,
    ids: () => ids(root),
    text: (id: string) => read(byId(root, id)),
  };
}

describe(`${P}: Popsat slovy`, () => {
  it(`${P}: věta z makety dá tabulku Návrh, Vrátit ji jedním krokem odebere a text zůstane`, async () => {
    const p = open();
    const was = p.s.model;
    const send = await p.design([
      { tools: [{ name: 'ceiling_context', input: { ceilingId: p.one().id } }] },
      p.compose,
      { text: 'Hotovo.' },
    ]);
    expect(JSON.stringify(send.requests[0]?.messages)).toContain(p.one().id);
    expect(send.requests[0]?.tools.map((t) => t.name)).not.toContain('wall_create');
    expect(p.text('ceiling-words-design').replace(/[|\u00a0]/g, ' ')).toMatch(
      /Základní výška 2 650 mm.*Pás po obvodu 500 mm, LED kaslík 2 500 mm.*Sníženina nad linkou 3 600 × 1 500 2 400 mm.*Ostrůvek nad stolem 1 800 × 900 2 400 mm.*Záclonový kaslík u oken 200 mm/,
    );
    expect(p.ids()).not.toContain('ceiling-words-go');
    expect(p.ids()).not.toContain('ceiling-words-reply');
    p.click('ceiling-words-drop');
    expect(p.s.model).toBe(was);
    expect(p.ids()).toContain('ceiling-words-go');
    expect(p.page().text).toBe(CEILING_SENTENCE);
  });

  it(`${P}: Nechat zavře stránku na kartě Přidat a celý návrh vrátí jedno Zpět`, async () => {
    const p = open();
    const was = p.s.model;
    await p.design([p.compose, { text: 'Míru digestoře jsem odhadl.' }]);
    expect(p.text('ceiling-words-reply')).toBe('Míru digestoře jsem odhadl.');
    p.click('ceiling-words-keep');
    expect(p.ids()).toContain('ceiling-add');
    expect(p.one().levels).toHaveLength(3);
    undoStep(p.s);
    expect(p.s.model).toBe(was);
  });

  it(`${P}: po ručním Zpět stránka znovu nabídne Navrhnout`, async () => {
    const p = open();
    await p.design([p.compose]);
    undoStep(p.s);
    p.show();
    expect(p.ids()).toContain('ceiling-words-go');
    expect(p.ids()).not.toContain('ceiling-words-design');
  });

  it(`${P}: otázka AI se ukáže a projekt se nezmění; jiný podhled AI změnit nesmí`, async () => {
    const p = open();
    const was = p.s.model;
    await p.design([{ text: 'Jak široká má být sníženina?' }]);
    expect(p.text('ceiling-words-reply')).toMatch(/Jak široká/);
    const room = Object.values(p.s.model.rooms).find((r) => r.name === 'Koupelna')?.id;
    await p.design([{ tools: [{ name: 'ceiling_compose', input: { roomId: room } }] }]);
    expect(p.text('ceiling-words-reply')).toMatch(/jiný podhled/);
    expect(p.s.model).toBe(was);
  });

  it(`${P}: odmítnutý návrh se zapsat nedá a holé Hotovo od AI ho nezamlčí`, async () => {
    const p = open();
    const was = p.s.model;
    const low = { ceilingId: p.one().id, clearHeight: 1500 };
    await p.design([{ tools: [{ name: 'ceiling_compose', input: low }] }, { text: 'Hotovo.' }]);
    expect(p.text('ceiling-words-reply')).toMatch(/Návrh se nepovedl, podhled se nezměnil/);
    expect(p.s.model).toBe(was);
    expect(p.ids()).toContain('ceiling-words-go');
  });

  it(`${P}: podhled upravený nebo smazaný během běhu AI se nepřepíše a uživatel se to dozví`, async () => {
    const p = open();
    const toast = vi.spyOn(p.s, 'toast');
    const id = p.one().id;
    await p.design([p.compose], () => p.s.run('ceiling.addLevel', { ceilingId: id, kind: 'band' }));
    expect(p.text('ceiling-words-reply')).toMatch(/mezitím upravili/);
    expect(p.one().levels).toHaveLength(1);
    const page = p.page();
    await designCeiling(p.s, Object.assign(page, { text: CEILING_SENTENCE }), {
      send: async (...a) => (p.s.run('ceiling.delete', { ceilingIds: [id] }), fakeSend([p.compose])(...a)),
    });
    expect(page.reply).toMatch(/zmizel/);
    expect(toast).toHaveBeenLastCalledWith(expect.stringMatching(/zmizel/), 'bad');
  });

  it(`${P}: otevření jiného projektu běh ukončí a do starého se nic nezapíše`, async () => {
    const p = open();
    const was = p.s.model;
    await p.design([p.compose], () => aiState(p.s).abort?.abort());
    expect(p.s.model).toBe(was);
    expect(p.text('ceiling-words-reply')).toMatch(/Přerušeno/);
  });

  it(`${P}: bez klíče nabídne zadat klíč, nebo zkopírovat zadání pro připojenou AI`, () => {
    const p = open();
    aiState(p.s).key = '';
    p.show();
    expect(p.ids()).toEqual(expect.arrayContaining(['ceiling-words-copy', 'ceiling-words-setup']));
    expect(p.ids()).not.toContain('ceiling-words-go');
    const task = wordsForConnected(p.s, p.one().id, 'pás s LED');
    expect(task).toMatch(/guide podhledy/);
    expect(task).toContain(p.one().id);
    p.click('ceiling-words-setup');
    expect(aiState(p.s)).toMatchObject({ setup: true, request: 1 });
  });

  it(`${P}: když v okně AI čeká jiný návrh, nic se nespustí`, async () => {
    const p = open();
    aiState(p.s).status = 'preview';
    const send = await p.design([p.compose]);
    expect(send.requests).toHaveLength(0);
    expect(p.text('ceiling-words-reply')).toMatch(/čeká jiný návrh/);
  });
});
