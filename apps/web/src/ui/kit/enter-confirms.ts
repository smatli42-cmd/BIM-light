// Enter v okně s formulářem stiskne jeho hlavní tlačítko (Revit, Archicad: Enter = OK). Enter na tlačítku, výběru
// nebo ve víceřádkovém textu patří jemu. V okně s více mírami (krov, import DXF) Enter v poli jen zapíše hodnotu
// jako všude v programu a okno potvrdí až mimo pole. Pole, které Enter používá samo, ho označí preventDefault.

const OWN =
  'button, a, select, textarea, summary, input[type="checkbox"], input[type="radio"], [role="option"]';
const MAIN = '.dlg-foot .btn-primary, .dlg-foot .btn.primary, .frame-foot .primary';

/** `field` = potvrdí i Enter v textovém poli (krátký formulář s názvem), `outside` = jen mimo pole. */
export type EnterMode = 'field' | 'outside';

export function enterConfirms(e: KeyboardEvent & { currentTarget: HTMLElement }, mode: EnterMode) {
  if (e.key !== 'Enter' || e.defaultPrevented || e.repeat || e.isComposing) return;
  if (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
  const at = e.target as HTMLElement;
  if (at !== e.currentTarget && at.closest(mode === 'field' ? OWN : `${OWN}, input`)) return;
  const main = e.currentTarget.querySelector<HTMLButtonElement>(MAIN);
  if (!main || main.disabled) return;
  e.preventDefault();
  main.click();
}
