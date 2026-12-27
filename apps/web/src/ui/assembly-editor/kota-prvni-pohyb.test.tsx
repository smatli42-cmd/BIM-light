// Nástroj Kóta editoru sestavy reaguje na myš hned, jak je zapnutý: posluchač pohybu se připojí se stejným
// vykreslením, ne až v odloženém efektu (nestálý e2e editor-sestavy „přichycení kóty“ – první pohyb se ztratil).
import {
  buildSample,
  findSample,
  sequentialIds,
  type FurnitureAssembly,
  type Id,
  type Sample,
} from '@bim-light/core';
import { render } from 'preact';
import { expect, it } from 'vitest';
import type { PlanePick } from '../../interaction/plane-pick.ts';
import { toggleAsmDimTool } from '../../session/assembly-dim-tool.ts';
import { Session } from '../../session/session.ts';
import { El, installDom } from '../../testing/tiny-dom.ts';
import { useDimPick } from './assembly-dim-hover.ts';

installDom();

const s = new Session(buildSample(findSample('editor-sestavy') as Sample, sequentialIds()));
const a = Object.values(s.model.furnitureAssemblies)[0] as FurnitureAssembly;

it('standard-rucni-kresleni 2.3 / STAV-nabytek A5d: první pohyb myši po zapnutí Kóty se neztratí', () => {
  const heard = new Map<string, (e: unknown) => void>();
  const stage = {
    addEventListener: (type: string, f: (e: unknown) => void) => heard.set(type, f),
    removeEventListener: (type: string) => heard.delete(type),
  } as unknown as HTMLElement;
  let pick: PlanePick | null = null;
  function Stage() {
    const at = { k: 0.001, x: 0, y: 0 }; // dosah přichycení 10 m: chytí se cokoli
    pick = useDimPick(s, a, 'front', stage, () => ({ x: 0, y: 0 }), at);
    return null;
  }
  toggleAsmDimTool(s, a.id as Id);
  render(<Stage />, new El('div') as never); // bez act: odložené efekty ještě neproběhly
  heard.get('pointermove')?.({ altKey: false });
  expect((pick as PlanePick | null)?.view()?.label).toBeTruthy();
});
