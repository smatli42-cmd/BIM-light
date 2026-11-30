// Okno Nastavení kót (pokyn uživatele 2026-11-30): vzhled kót ve stylu aktivního pohledu – zakončení, pera,
// číslo, odkazové čáry, jednotky (obdoba Revit Dimension Type / Archicad Dimension Settings). Každá změna je
// příkaz style.setDimensionSettings (Ctrl+Z ji vrátí) a hned se projeví na výkrese; Uložit jako styl založí
// nový styl (style.create) a použije ho v pohledu. Otevírá se z Nastavení, panelu Vrstvy i vybrané kóty.
import {
  DIMENSION_LABELS,
  resolveDimensionSettings,
  styleOfView,
  type DimensionSettings,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { useSession } from '../use-session.ts';
import { DimensionFields } from './DimensionFields.tsx';

const opened = new WeakSet<Session>();

export function openDimensionSettings(s: Session) {
  opened.add(s);
  s.changed();
}

function close(s: Session) {
  opened.delete(s);
  s.changed();
}

function saveAsStyle(s: Session, styleId: string, name0: string, dim: DimensionSettings) {
  const name = window.prompt('Název nového stylu', `${name0} – kóty`)?.trim();
  if (!name) return;
  const r = s.run('style.create', { name, fromStyleId: styleId, dimension: dim });
  const id = r.ok ? r.created[0] : undefined;
  if (id) s.run('view.setStyle', { viewId: s.view.id, styleId: id });
}

export function DimensionSettingsDialog({ s }: { s: Session }) {
  useSession(s);
  if (!opened.has(s)) return null;
  const style = styleOfView(s.model.display, s.view);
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
        <DimensionFields dim={dim} labels={DIMENSION_LABELS} onSet={set} />
        <div class="dim-settings-actions">
          <button
            data-testid="dim-settings-reset"
            title="Šikmá čárka 2 mm, číslo 2,5 mm 1 mm nad čarou, mm (ČSN 01 3420)"
            onClick={() =>
              s.run('style.setDimensionSettings', { styleId: style.id, settings: {}, reset: true })
            }
          >
            Výchozí (ČSN)
          </button>
          <button data-testid="dim-settings-save" onClick={() => saveAsStyle(s, style.id, style.name, dim)}>
            Uložit jako styl…
          </button>
          <button data-testid="dim-settings-done" onClick={() => close(s)}>
            Hotovo
          </button>
        </div>
      </div>
    </div>
  );
}
