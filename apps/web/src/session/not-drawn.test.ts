// Nález ze skutečného projektu (vydání 5, bod 6a): když výpočet místnosti nebo řezu selže, program to ukáže – v Kontrole
// celého modelu i v app_state. Poškozená data jsou vymyšlená (nečíslo v ukázkovém domě).
import { buildSample, findSample, sequentialIds, type Model, type Sample } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { startLiveErrors, stopLiveErrors } from '../ai/live/live-errors.ts';
import { runLiveTool } from '../ai/live/live-runner.ts';
import { checkModel, integrityText } from './check-issues.ts';
import { Session } from './session.ts';
import { openStorey } from './sets.ts';

const P = 'nálezy z praxe 1. 1. 2027 / 6a';
const house = buildSample(findSample('dum') as Sample, sequentialIds());

/** Dům s místností, jejíž výpočet spadne; `null` = bez místnosti. */
function broken(): { model: Model; id: string } {
  const room = Object.values(house.rooms)[0]!;
  const bad = { ...room, floorOffset: Number.NaN };
  return { model: { ...house, rooms: { ...house.rooms, [room.id]: bad } }, id: room.id };
}
const errors = (s: Session) =>
  (runLiveTool(s, 'app.state', {}).data as { errors: { source: string; message: string }[] }).errors;

describe(`${P}: selhání výpočtu je vidět`, () => {
  it('app_state nese místnost, která nejde spočítat; zdravý dům chybu nemá', () => {
    startLiveErrors();
    const { model, id } = broken();
    expect(errors(new Session(house))).toEqual([]);
    const list = errors(new Session(model)).filter((e) => e.message.includes(id));
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ source: 'drawing' });
    stopLiveErrors();
  });

  it('kontrola celého modelu řekne, co v otevřeném okně chybí a na kterém podlaží je nález', () => {
    const { model, id } = broken();
    const s = new Session(model);
    openStorey(s, model.rooms[id]!.storeyId);
    const text = integrityText(checkModel(s));
    expect(text).toContain('nevykreslilo se – Místnost');
    expect(text).toContain('Varování jsou na podlaží');
    const fine = new Session(house);
    openStorey(fine, model.rooms[id]!.storeyId);
    expect(integrityText(checkModel(fine))).not.toContain('nevykreslilo');
  });
});
