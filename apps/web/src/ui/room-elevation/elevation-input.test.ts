// Fronta R1207-4: tažení počátku ve výkresu obkladu – stejný posun = tentýž zkušební model (bez přepočtu).
import { buildSample, elevationOrigins, findSample, sequentialIds } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { Viewport } from '../../canvas/viewport.ts';
import { Session } from '../../session/session.ts';
import { ElevationInput } from './elevation-input.ts';

describe('fronta R1207-4 / rozhodnuti-prvky-stavby 9: náhled tažení počátku ve výkresu obkladu', () => {
  it('stejný posun vrátí tentýž zkušební model, jiný posun nový; puštění = jeden příkaz', () => {
    const s = new Session(buildSample(findSample('vykres-obkladu')!, sequentialIds()));
    const id = Object.keys(s.model.roomElevations)[0]!;
    const v = new Viewport();
    const input = new ElevationInput(s, id, v);
    const start = v.toScreen(elevationOrigins(s.model, id)[0]!.at);
    input.down(start, 0);
    input.move({ x: start.x + 20, y: start.y }, false);
    const a = input.previewModel();
    expect(a).not.toBeNull();
    expect(input.previewModel()).toBe(a);
    input.move({ x: start.x + 20, y: start.y }, false);
    expect(input.previewModel()).toBe(a);
    input.move({ x: start.x + 40, y: start.y }, false);
    const b = input.previewModel();
    expect(b).not.toBe(a);
    const before = s.model;
    input.up();
    expect(s.model).not.toBe(before);
    expect(input.previewModel()).toBeNull();
  });
});
