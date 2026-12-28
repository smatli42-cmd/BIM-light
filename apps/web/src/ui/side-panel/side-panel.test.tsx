// Vrstvy, Nápověda a nastavení pravého panelu R6 (docs/STAV-pravy-panel.md, akceptace 5 a 7).
import { buildSample, findSample, sequentialIds, type Sample } from '@bim-light/core';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { expect, it, vi } from 'vitest';
import { Session } from '../../session/session.ts';
import { sidePanel } from '../../session/side-panel.ts';
import { byId, El, fire, ids, installDom } from '../../testing/tiny-dom.ts';
import { useSession } from '../use-session.ts';

installDom();
vi.stubGlobal('window', {
  innerWidth: 1366,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
});
const { ComboTop } = await import('./ComboTop.tsx');
const { HelpHome } = await import('./HelpHome.tsx');
const { AboutProjectItem, PanelModeItems } = await import('./SettingsItems.tsx');

const T = 'STAV-pravy-panel';

function mount(s: Session, draw: () => preact.ComponentChild) {
  const root = new El('div');
  const View = () => (useSession(s), (<>{draw()}</>));
  act(() => render(<View />, root as never));
  return { root, click: (id: string) => act(() => fire(byId(root, id), 'click')) };
}

it(`${T} 7: nabídka vedle výběru kombinace má Uložit, Přejmenovat, Přepsat, Smazat i obě nastavení`, () => {
  const s = new Session(buildSample(findSample('dum') as Sample, sequentialIds()));
  const { root, click } = mount(s, () => <ComboTop s={s} view={s.view} plan style="Studie" />);
  expect(ids(root)).toContain('layer-combo-select');
  click('layer-combo-menu');
  expect(ids(root)).toEqual(
    expect.arrayContaining([
      'layer-combo-save-as',
      'layer-combo-rename',
      'layer-combo-overwrite',
      'layer-combo-delete',
      'layers-display-settings',
      'layers-dim-settings',
    ]),
  );
});

it(`${T} 7: Nápověda má nahoře lekce a kapitoly, kapitola se rozbalí na stránky a stránka se otevře`, () => {
  const s = new Session();
  const page = vi.fn();
  const { root, click } = mount(s, () => <HelpHome s={s} links={{ page } as never} />);
  expect(ids(root)).toEqual(expect.arrayContaining(['lesson-environment', 'lesson-editing']));
  click('help-chapter-Začínáme');
  click('help-page-prostredi');
  expect(page).toHaveBeenCalledWith('prostredi');
});

it(`${T} 5, 6: Nastavení přepne chování panelu a O projektu otevře Údaje`, () => {
  const s = new Session();
  const close = vi.fn();
  const { root, click } = mount(s, () => (
    <>
      <AboutProjectItem s={s} close={close} />
      <PanelModeItems s={s} close={close} />
    </>
  ));
  expect(byId(root, 'settings-panel-slide').getAttribute('aria-pressed')).toBe('true');
  click('settings-panel-beside');
  expect(sidePanel(s).mode).toBe('beside');
  click('settings-about');
  expect(sidePanel(s).open).toBe('info');
  expect(close).toHaveBeenCalledTimes(2);
});
