// Záchrana dat (základ 35): Stáhnout projekt (záchrana) a Obnovit rozhraní. Obojí funguje i v bezpečném
// režimu. Nejsou to příkazy modelu (model nemění), proto nejsou v registru pro AI (Rozhodl Code).
import { serializeProject, versionedFileName } from '@bim-light/core';
import { browserPlatform } from '../../platform/browser.ts';
import { clearUiStorage } from '../../platform/stored.ts';
import type { Session } from '../../session/session.ts';
import { applyPanelSizes, applyWindowSplit } from '../panel-sizes.ts';
import { LOOK_DEFAULT } from '../theme.ts';

/** Bezpečný název souboru z názvu projektu. */
const baseName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'projekt';

/** Stáhne aktuální model jako soubor projektu .bim (stejný formát jako ruční uložení). */
export function downloadProject(s: Session) {
  try {
    const name = versionedFileName(`${baseName(s.model.project.name)}_zachrana`, new Date());
    void browserPlatform
      .writeTextAtomic(name, serializeProject(s.model))
      .then(() => s.toast(`Staženo: ${name}`, 'ok'))
      .catch((e: unknown) => s.toast(`Stažení se nepovedlo: ${String(e)}`, 'bad'));
  } catch (e) {
    s.toast(`Stažení se nepovedlo: ${e instanceof Error ? e.message : String(e)}`, 'bad');
  }
}

/** Smaže nastavení rozhraní (panely, motiv, velikost, okna) a použije výchozí; projekt ani model nemění. */
export function resetUi(s: Session) {
  clearUiStorage();
  applyPanelSizes();
  applyWindowSplit();
  s.setLook({ ...LOOK_DEFAULT });
  s.toast('Rozhraní obnoveno na výchozí.', 'ok');
}
