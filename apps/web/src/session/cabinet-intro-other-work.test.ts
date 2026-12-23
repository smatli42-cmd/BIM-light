// Nová skříň: práce udělaná mezitím jinde se neztratí ani neslije (revize 2026-12-24 RN-41).
import { type Id } from '@bim-light/core';
import { expect, it } from 'vitest';
import { cancelIntro, finishIntro, startNewCabinet, updateIntro } from './cabinet-intro.ts';
import { Session } from './session.ts';

function begin() {
  const s = new Session();
  const id = startNewCabinet(s) as Id;
  const storeyId = Object.keys(s.model.storeys)[0] as Id;
  // Uživatel mezitím přepne na půdorys a postaví jiný kus.
  const r = s.run('cabinet.create', {
    storeyId,
    point: { x: 5000, y: 0 },
    width: 600,
    height: 720,
    depth: 560,
  });
  return { s, id, other: (r.ok ? r.created[0] : '') as Id };
}

it('STAV-nabytek (revize 2026-12-24): Zrušit v úvodním formuláři zahodí jen novou skříň, ne práci udělanou mezitím', () => {
  const { s, id, other } = begin();
  cancelIntro(s);
  expect(s.model.cabinets[id]).toBeUndefined();
  expect(s.model.cabinets[other]).toBeDefined();
});

it('STAV-nabytek (revize 2026-12-24): Vytvořit neslije cizí práci do kroku „Nová skříň“', () => {
  const { s } = begin();
  finishIntro(s);
  s.undo();
  s.redo();
  s.undo();
  // Jedno Zpět smí vrátit buď druhý kus, nebo novou skříň, ne oboje.
  expect(Object.keys(s.model.cabinets).length).toBe(1);
});

it('STAV-nabytek (revize 2026-12-24): bez cizí práce je Vytvořit jeden krok Zpět a Zrušit nenechá materiály', () => {
  // V prázdném projektu založí skříň i materiály rolí – ty k ní patří.
  const s = new Session();
  const materials = s.model.materials;
  startNewCabinet(s);
  updateIntro(s, { width: 1200 });
  finishIntro(s);
  s.undo();
  expect(Object.keys(s.model.cabinets)).toEqual([]);
  startNewCabinet(s);
  updateIntro(s, { back: false });
  cancelIntro(s);
  expect(Object.keys(s.model.cabinets)).toEqual([]);
  expect(s.model.materials).toEqual(materials);
});
