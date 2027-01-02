// Záznam kroků pro AI (docs/STAV-odolnost.md, záznam kroků 3 a 5): app.log čte minulý pád i tento běh, app.state na pád
// upozorní a do záznamu se nedostane nic z projektu.
import { buildSample, findSample, sequentialIds, type StepLog } from '@bim-light/core';
import { recordLive } from '../../session/step-log/install.ts';
import { afterEach, describe, expect, it } from 'vitest';
import { Session } from '../../session/session.ts';
import { StepRecorder } from '../../session/step-log/recorder.ts';
import { stepLog } from '../../session/step-log/state.ts';
import { runLiveCall } from './live-runner.ts';

const P = 'STAV-odolnost / záznam kroků';
const session = () => new Session(buildSample(findSample('zaznam-padu')!, sequentialIds()));
type Data = {
  crash: StepLog | null;
  now: { steps: { name: string; text: string }[] };
  lastCrash?: { step: string };
};
const data = async (s: Session, tool: string, args = {}) =>
  ((await runLiveCall(s, tool, args)) as { data: unknown }).data as Data;

function record() {
  stepLog.recorder = new StepRecorder({
    ...{ run: 'b2', build: 'x', now: () => 5000, clock: () => 0, memory: () => undefined },
    save: () => undefined,
  });
}
afterEach(() => void Object.assign(stepLog, { recorder: null, crash: null }));

describe(P, () => {
  it(`${P} 3: app.log vrátí pád i tento běh, app.state jen upozornění, dokud ho uživatel nezavře`, async () => {
    record();
    const s = session();
    expect((await data(s, 'app.state')).lastCrash).toBeUndefined();
    stepLog.crash = {
      ...{ v: 1, run: 'b1', build: 'x', started: 1, beat: 2, events: [] },
      steps: [{ name: 'wall.move', from: 'AI', at: 1, state: 'běží' }],
    };
    expect((await data(s, 'app.state')).lastCrash?.step).toMatch(/^AI: .*wall\.move.*nedoběhl$/);
    const log = await data(s, 'app.log', { steps: 1 });
    expect(log.crash?.run).toBe('b1');
    expect(log.now.steps.map((x) => x.name)).toEqual(['app.state']);
    stepLog.crash = { ...stepLog.crash, seen: true };
    expect((await data(s, 'app.state')).lastCrash).toBeUndefined();
  });

  it(`${P} 3: nepovedené asynchronní volání je v záznamu nepovedené; chyba záznamu odpověď AI nezruší`, async () => {
    record();
    const s = session();
    const bad = { ok: false, error: { code: 'x', message: 'y' } };
    expect(await recordLive(s, 'app.capture', {}, () => Promise.resolve(bad))).toBe(bad);
    expect(stepLog.recorder?.log().steps.at(-1)).toMatchObject({ name: 'app.capture', failed: true });
    stepLog.recorder!.start = () => {
      throw new Error('záznam');
    };
    expect(await recordLive(s, 'app.capture', {}, () => bad)).toBe(bad);
  });

  it(`${P} 5: u volání AI se zapíše jen příkaz z registru, žádné parametry, názvy ani neznámé jméno`, async () => {
    record();
    const s = session();
    const storey = { name: 'Podkroví Novákovi', elevation: 3000, height: 2800 };
    await runLiveCall(s, 'command.run', { name: 'storey.create', args: storey });
    await runLiveCall(s, 'command.run', { name: 'Kuchyň Novákovi', args: {} });
    await runLiveCall(s, 'Obývák Novákovi', {});
    const { now } = await data(s, 'app.log', { steps: 50 });
    expect(now.steps.map((x) => x.name)).toEqual(['storey.create', 'command.run', 'app.neznámý']);
    expect(JSON.stringify(now)).not.toMatch(/Novák|3000|2800/);
  });
});
