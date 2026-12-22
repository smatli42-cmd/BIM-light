// Nálezy fronty v exportu IFC (48-2, 48-3, 49-1, 49-2), ověřeno knihovnou web-ifc.
import { beforeAll, describe, expect, it } from 'vitest';
import * as WebIFC from 'web-ifc';
import { fixture, room } from '../../core/src/testing/fixture.ts';
import { exportIfc } from './export.ts';
import { str } from './step.ts';

const api = new WebIFC.IfcAPI();
beforeAll(async () => {
  await api.Init();
});

function open(text: string) {
  const id = api.OpenModel(Uint8Array.from(text, (ch) => ch.charCodeAt(0)));
  const lines = (type: number) => {
    const v = api.GetLineIDsWithType(id, type);
    return Array.from({ length: v.size() }, (_, i) => api.GetLine(id, v.get(i)));
  };
  const line = (ref: { value: number }) => api.GetLine(id, ref.value);
  return { lines, line, close: () => api.CloseModel(id) };
}

describe('fronta 48-3: znaky mimo BMP v textu STEP', () => {
  it('fronta 48-3: emoji jde jako \\X4\\, české písmeno jako \\X2\\', () => {
    expect(str('č😀').raw).toBe("'\\X2\\010D\\X0\\\\X4\\0001F600\\X0\\'");
  });
});
