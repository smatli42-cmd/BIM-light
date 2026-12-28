// Drobnosti rozhraní R8 (04-4, K4-1, K5-5).
import type { Id } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { El, installDom } from '../testing/tiny-dom.ts';
import { closeStoreySettings, openStoreySettings } from '../ui/storeys/storey-actions.ts';
import { Session } from './session.ts';
import { switchSet } from './sets.ts';
import { hideSelection, selectedElements } from './temporary.ts';

installDom();
const { StoreySettingsDialog } = await import('../ui/storeys/StoreySettingsDialog.tsx');

const T = 'návrh revize rozhraní / R8 drobnosti';

function wall(s: Session, y: number): Id {
  const path = { kind: 'line', start: { x: 0, y }, end: { x: 5000, y } };
  const r = s.run('wall.create', { storeyId: s.storeyId, typeId: s.wallTypeId, path });
  return (r.ok ? r.created[0] : '') as Id;
}
const otherStyle = (s: Session) =>
  Object.keys(s.model.display.styles).find((id) => id !== s.view.styleId) as Id;

describe(T, () => {
  it(`${T} 04-4: Zpět po přepnutí sady vrátí poslední stěnu a sada zůstane`, () => {
    const s = new Session();
    const id = wall(s, 0);
    const style = otherStyle(s);
    switchSet(s, style);
    expect(s.view.styleId).toBe(style);
    s.undo();
    expect(s.model.elements[id]).toBeUndefined();
    expect(s.view.styleId).toBe(style);
  });

  it(`${T} K4-1: Ctrl+Z v okně vrací jen změny od otevření, po zavření zase všechno; i při druhém otevření`, () => {
    const s = new Session();
    const [a, b] = [wall(s, 0), wall(s, 3000)];
    const root = new El('div');
    const draw = () => act(() => render(<StoreySettingsDialog s={s} />, root as never));
    openStoreySettings(s);
    draw();
    expect(s.undo()).toBe(false);
    s.run('storey.update', { storeyId: s.storeyId, name: 'Přízemí' });
    expect(s.undo()).toBe(true);
    expect(s.undo()).toBe(false);
    closeStoreySettings(s);
    draw();
    expect(s.undo()).toBe(true);
    expect(s.model.elements[b]).toBeUndefined();
    openStoreySettings(s);
    draw();
    expect(s.undo()).toBe(false);
    closeStoreySettings(s);
    draw();
    expect(s.undo()).toBe(true);
    expect(s.model.elements[a]).toBeUndefined();
  });

  it(`${T} K5-5: Alt+H skryje výškovou kótu v řezu`, () => {
    const s = new Session();
    const r = s.run('section.create', { start: { x: 0, y: 0 }, end: { x: 5000, y: 0 } });
    const sectionId = (r.ok ? r.created[0] : '') as Id;
    const ref = { kind: 'storey', storeyId: s.storeyId };
    const d = s.run('levelDim.create', { sectionId, ref, at: 1000 });
    s.selection.only('levelDimIds', d.ok ? d.created : []);
    // Dotaz na výběr běží při každém vykreslení info boxu, proto nesmí nic hlásit (smyčka překreslení).
    const toast = vi.spyOn(s, 'toast');
    expect(selectedElements(s)).toHaveLength(1);
    expect(toast).not.toHaveBeenCalled();
    expect(hideSelection(s, sectionId)).toBe(true);
    expect(s.model.sections[sectionId]?.temporary).toBeTruthy();
  });
});
