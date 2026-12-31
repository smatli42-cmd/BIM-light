// Skrytá záložka: časovače prohlížeče stojí (tady falešné hodiny, které nikdo neposune), práce pro AI musí jít dál.
import { options } from 'preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { registerSurface, waitSurface } from '../ai/live/live-surfaces.ts';
import { Session } from '../session/session.ts';
import { pause, runEffectsWhenHidden } from './hidden-tab.ts';

const P = 'nález z praxe 2026-12-31 / skrytá záložka';
const show = (visibilityState: DocumentVisibilityState) => {
  vi.stubGlobal('document', { visibilityState });
  // Skrytá záložka snímek obrazovky nedostane; ve viditelné test stačí s časovačem.
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
};
const draw = () => ({}) as HTMLCanvasElement;
const before = options.requestAnimationFrame;

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
  });
  runEffectsWhenHidden();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete options.requestAnimationFrame;
  if (before) options.requestAnimationFrame = before;
});

it(`${P}: plátno, které vznikne v efektu, najde snímek bez jediného tiku časovače`, async () => {
  const s = new Session();
  show('hidden');
  // Preact takhle spouští useEffect, ve kterém se plátno okna zapíše.
  options.requestAnimationFrame?.(() => registerSurface(s, 'plan:0', { kind: '2d', draw }));
  expect((await waitSurface(s, 'plan:0'))?.draw).toBe(draw);
});

it(`${P}: snímek nevezme plátno předchozího řezu`, async () => {
  const s = new Session();
  show('hidden');
  registerSurface(s, 'plan:0', { kind: '2d', sectionId: 'A', draw });
  expect((await waitSurface(s, 'plan:0', 'A', 0))?.sectionId).toBe('A');
  const next = waitSurface(s, 'plan:0', 'B');
  registerSurface(s, 'plan:0', { kind: '2d', sectionId: 'B', draw });
  expect((await next)?.sectionId).toBe('B');
});

it(`${P}: viditelná záložka čeká dál časovačem a efekty po snímku obrazovky`, async () => {
  show('visible');
  const done = vi.fn();
  void pause(50).then(done);
  options.requestAnimationFrame?.(done);
  await Promise.resolve();
  expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(60);
  expect(done).toHaveBeenCalledTimes(2);
});
