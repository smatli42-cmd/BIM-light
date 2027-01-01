// Okno Nastavení kót (pokyn uživatele 2026-11-30): vzhled kót ve stylu aktivního pohledu – zakončení, pera,
// číslo, odkazové čáry, jednotky (obdoba Revit Dimension Type / Archicad Dimension Settings). Rychlá pole
// nad položkami kresby `dimension.*` a `text.*`: změna je příkaz display.setItems a hned se projeví na výkrese; Uložit jako styl založí
// nový styl (style.create) a použije ho v pohledu. Otevírá se z Nastavení, panelu Vrstvy i vybrané kóty.
import {
  DIMENSION_DIALOG_ITEMS,
  DIMENSION_FORM_ITEMS,
  dimensionForm,
  dimensionFormPatches,
  styleOfView,
  viewDrawingFont,
} from '@bim-light/core';
import { closeDimensionSettings, dimensionSettingsSection } from '../../session/dimension-settings-dialog.ts';
import { localKeys, resetLookItems, setLookItems, type LookView } from '../../session/look-items.ts';
import type { Session } from '../../session/session.ts';
import { useUndoScope } from '../kit/use-undo-scope.ts';
import { IconButton } from '../icons/Icon.tsx';
import { useSession } from '../use-session.ts';
import { DimensionFields } from './DimensionFields.tsx';
import { FontPicker } from './FontPicker.tsx';
import { TextStyleFields } from './TextStyleFields.tsx';
import { oneStep } from '../../session/history.ts';
import { slovo } from '../../session/sada-okna.ts';

export { openDimensionSettings } from '../../session/dimension-settings-dialog.ts';

const close = closeDimensionSettings;

/** Nový styl ze stylu pohledu i s jeho místní úpravou kót; pohled nebo řez ho začne používat. */
function saveAsStyle(s: Session, v: LookView, sectionId: string | null) {
  const style = styleOfView(s.model.display, v);
  const name = window.prompt(slovo('Název nového stylu', 'Název nové sady'), `${style.name} – kóty`)?.trim();
  if (!name) return;
  const keys = localKeys(v, DIMENSION_DIALOG_ITEMS);
  const items = Object.fromEntries(keys.map((k) => [k, v.local.items?.[k]]));
  oneStep(s, slovo('Nový styl z nastavení kót', 'Nová sada z nastavení kót'), () => {
    const r = s.run('style.create', { name, fromStyleId: style.id, items });
    const id = r.ok ? r.created[0] : undefined;
    if (id && sectionId) s.run('section.update', { sectionId, styleId: id });
    else if (id) s.run('view.setStyle', { viewId: s.view.id, styleId: id });
  });
}

/** Výchozí (ČSN): kóty celé a barva, kterou okno dalo výškovým kótám; jejich zápis výšky zůstane. */
const reset = (s: Session, v: LookView) =>
  oneStep(s, 'Výchozí nastavení kót', () => {
    resetLookItems(s, v, DIMENSION_FORM_ITEMS);
    setLookItems(s, v, dimensionFormPatches({ color: null }));
  });

/** Tlačítka okna: Výchozí (ČSN), Uložit jako styl…, Hotovo. */
function Actions({ s, v, sectionId }: { s: Session; v: LookView; sectionId: string | null }) {
  return (
    <div class="dim-settings-actions">
      <button
        data-testid="dim-settings-reset"
        title="Šikmá čárka 2 mm, číslo 2,5 mm 1 mm nad čarou, mm (ČSN 01 3420)"
        onClick={() => reset(s, v)}
      >
        Výchozí (ČSN)
      </button>
      <button data-testid="dim-settings-save" onClick={() => saveAsStyle(s, v, sectionId)}>
        Uložit jako styl…
      </button>
      <button data-testid="dim-settings-done" onClick={() => close(s)}>
        Hotovo
      </button>
    </div>
  );
}

export function DimensionSettingsDialog({ s }: { s: Session }) {
  useSession(s);
  const sectionId = dimensionSettingsSection(s);
  useUndoScope(s, 'dimension-settings', sectionId !== undefined);
  if (sectionId === undefined) return null;
  const sec = sectionId ? s.model.sections[sectionId] : undefined;
  // Smazaný řez: okno zmizí, nepřepne se potichu na styl půdorysu (kontrola rozdílu 2026-12-12).
  if (sectionId && !sec) return null;
  const v: LookView = sec ?? s.view;
  const style = styleOfView(s.model.display, v);
  const own = localKeys(v, DIMENSION_DIALOG_ITEMS).length > 0;
  return (
    <div class="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && close(s)}>
      <div
        class="dialog dim-settings-dialog panel"
        role="dialog"
        aria-label="Nastavení kót"
        data-testid="dim-settings-dialog"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') close(s);
        }}
      >
        <div class="find-head">
          <strong>
            Nastavení kót · {slovo('styl', 'sada')} {style.name}
          </strong>
          <span class="muted">
            {own
              ? 'Pohled má část kót upravenou místně, ta se mění jen v něm; Ctrl+Z změnu vrátí.'
              : slovo(
                  'Platí pro všechny pohledy a řezy se stylem; Ctrl+Z změnu vrátí.',
                  'Platí pro všechny pohledy a řezy v této sadě; Ctrl+Z změnu vrátí.',
                )}
          </span>
          <IconButton icon="close" label="Zavřít" testid="dim-settings-close" onClick={() => close(s)} />
        </div>
        <fieldset class="dim-settings-font">
          <legend>{slovo('Písmo výkresu stylu', 'Písmo výkresu sady')}</legend>
          <FontPicker
            testid="style-drawingFont"
            label="Písmo textů výkresu"
            value={viewDrawingFont(s.model.display, v)}
            nullLabel="ISOCPEUR (výchozí)"
            onSet={(font) => setLookItems(s, v, { 'text.drawing': { options: { font } } })}
          />
        </fieldset>
        <TextStyleFields s={s} v={v} />
        <DimensionFields
          dim={dimensionForm(s.model.display, v)}
          onSet={(p) => setLookItems(s, v, dimensionFormPatches(p))}
        />
        <Actions s={s} v={v} sectionId={sec ? sec.id : null} />
      </div>
    </div>
  );
}
