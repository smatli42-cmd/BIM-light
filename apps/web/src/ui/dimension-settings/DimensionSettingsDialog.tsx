// Okno Nastavení kót (pokyn uživatele 2026-11-30): vzhled kót ve stylu aktivního pohledu – zakončení, pera,
// číslo, odkazové čáry, jednotky (obdoba Revit Dimension Type / Archicad Dimension Settings). Každá změna je
// příkaz style.setDimensionSettings (Ctrl+Z ji vrátí) a hned se projeví na výkrese; Uložit jako styl založí
// nový styl (style.create) a použije ho v pohledu. Otevírá se z Nastavení, panelu Vrstvy i vybrané kóty.
import {
  DIMENSION_LABELS,
  resolveDimensionSettings,
  styleDrawingFont,
  styleOfView,
  type DimensionSettings,
} from '@bim-light/core';
import { closeDimensionSettings, dimensionSettingsSection } from '../../session/dimension-settings-dialog.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { useSession } from '../use-session.ts';
import { DimensionFields } from './DimensionFields.tsx';
import { FontPicker } from './FontPicker.tsx';
import { TextStyleFields } from './TextStyleFields.tsx';
import { oneStep } from '../../session/history.ts';

export { openDimensionSettings } from '../../session/dimension-settings-dialog.ts';

const close = closeDimensionSettings;

function saveAsStyle(
  s: Session,
  styleId: string,
  name0: string,
  dim: DimensionSettings,
  sectionId: string | null,
) {
  const name = window.prompt('Název nového stylu', `${name0} – kóty`)?.trim();
  if (!name) return;
  oneStep(s, 'Nový styl z nastavení kót', () => {
    const r = s.run('style.create', { name, fromStyleId: styleId, dimension: dim });
    const id = r.ok ? r.created[0] : undefined;
    if (id && sectionId) s.run('section.update', { sectionId, styleId: id });
    else if (id) s.run('view.setStyle', { viewId: s.view.id, styleId: id });
  });
}

/** Tlačítka okna: Výchozí (ČSN), Uložit jako styl…, Hotovo. */
function Actions({
  s,
  styleId,
  name,
  dim,
  sectionId,
}: {
  s: Session;
  styleId: string;
  name: string;
  dim: DimensionSettings;
  sectionId: string | null;
}) {
  return (
    <div class="dim-settings-actions">
      <button
        data-testid="dim-settings-reset"
        title="Šikmá čárka 2 mm, číslo 2,5 mm 1 mm nad čarou, mm (ČSN 01 3420)"
        onClick={() => s.run('style.setDimensionSettings', { styleId, settings: {}, reset: true })}
      >
        Výchozí (ČSN)
      </button>
      <button data-testid="dim-settings-save" onClick={() => saveAsStyle(s, styleId, name, dim, sectionId)}>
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
  if (sectionId === undefined) return null;
  const sec = sectionId ? s.model.sections[sectionId] : undefined;
  // Smazaný řez: okno zmizí, nepřepne se potichu na styl půdorysu (kontrola rozdílu 2026-12-12).
  if (sectionId && !sec) return null;
  const style = styleOfView(s.model.display, sec ?? s.view);
  const dim = resolveDimensionSettings(s.model.display, style);
  const set = (settings: Partial<DimensionSettings>) =>
    s.run('style.setDimensionSettings', { styleId: style.id, settings });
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
          <strong>Nastavení kót · styl {style.name}</strong>
          <span class="muted">Platí pro všechny pohledy a řezy se stylem; Ctrl+Z změnu vrátí.</span>
          <IconButton icon="close" label="Zavřít" testid="dim-settings-close" onClick={() => close(s)} />
        </div>
        <fieldset class="dim-settings-font">
          <legend>Písmo výkresu stylu</legend>
          <FontPicker
            testid="style-drawingFont"
            label="Písmo textů výkresu"
            value={styleDrawingFont(style)}
            nullLabel="ISOCPEUR (výchozí)"
            onSet={(fontFamily) => s.run('style.setDrawingFont', { styleId: style.id, fontFamily })}
          />
        </fieldset>
        <TextStyleFields s={s} style={style} />
        <DimensionFields dim={dim} labels={DIMENSION_LABELS} onSet={set} />
        <Actions s={s} styleId={style.id} name={style.name} dim={dim} sectionId={sec ? sec.id : null} />
      </div>
    </div>
  );
}
