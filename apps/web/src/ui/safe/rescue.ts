// Záchrana dat (základ 35): Stáhnout projekt (záchrana) a Obnovit rozhraní. Obojí funguje i v bezpečném
// režimu. Nejsou to příkazy modelu (model nemění), proto nejsou v registru pro AI (Rozhodl Code).
import { safeFileName, serializeProject, versionedFileName } from '@bim-light/core';
import { browserPlatform } from '../../platform/browser.ts';
import { clearUiStorage } from '../../platform/stored.ts';
import type { Session } from '../../session/session.ts';
import { endLesson } from '../../lessons/runner.ts';
import { applyPanelSizes, applyWindowSplit } from '../panel-sizes.ts';
import { LOOK_DEFAULT } from '../theme.ts';
import { setLook } from '../../session/look.ts';
import { resetPanelMode } from '../../session/side-panel.ts';

/** Stáhne aktuální model jako soubor projektu .bim (stejný formát jako ruční uložení). */
export function downloadProject(s: Session) {
  try {
    // Záchrana stahuje projekt uživatele, ne cvičný projekt lekce (revize 05-1).
    endLesson(s);
    const name = versionedFileName(`${safeFileName(s.model.project.name)}_zachrana`, new Date());
    void browserPlatform
      .writeTextAtomic(name, serializeProject(s.model, { rescue: true }))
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
  resetPanelMode(s);
  setLook(s, { ...LOOK_DEFAULT });
  s.toast('Rozhraní obnoveno na výchozí.', 'ok');
}
