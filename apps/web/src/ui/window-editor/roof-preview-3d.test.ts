// 3D náhled typu střešního okna v editoru (Rozhodl Code 48, chyba od uživatele 2026-12-12 „v editoru typu je
// ve 3D okno ve stěně“): tělesa střechy se skladbou a okna ve střeše, kamera míří na okno ve střeše.
import { describe, expect, it } from 'vitest';
import { templateByKey, typeFromTemplate, type WindowType } from '@bim-light/core';
import { cameraPosition } from './preview-scene.ts';
import { roofPreview3D } from './roof-preview-3d.ts';

const N = 'STAV-okna-dvere RC 48';
const typeOf = (key: string): WindowType => ({
  ...typeFromTemplate(templateByKey(key)!),
  id: key,
  mark: 'O1',
});

describe(`${N}: 3D náhled střešního okna ve střeše`, () => {
  it(`${N}: střešní typ – tělesa střechy (víc materiálů skladby) a okna, střed nad okapem ve střeše`, () => {
    const t = typeOf('stresni-kyvne-78x118');
    const r = roofPreview3D(t);
    expect(r).not.toBeNull();
    const colors = new Set(r!.parts.map((p) => p.color));
    expect(colors.size).toBeGreaterThan(3);
    expect(r!.center.z).toBeGreaterThan(500);
    const cam = cameraPosition(t, { yaw: -0.5, pitch: 0.7, dist: 2.6 });
    expect(cam.center.z).toBeCloseTo(r!.center.z, 6);
  });

  it(`${N}: okno do stěny náhled střechy nedostane (zůstává kus stěny)`, () => {
    expect(roofPreview3D(typeOf('okno-1k'))).toBeNull();
  });
});
