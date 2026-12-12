// Info box nástroje Okno / Dveře (katalog okna-dveře 21): výběr typu projektu nebo šablony z knihovny,
// levé / pravé (mezerník), stav nových prvků. Šablona se do projektu zkopíruje až prvním vložením.
import { ROOF_WINDOW_TEMPLATES, WINDOW_TEMPLATES, type WindowKind } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { roofWindowDefaults } from '../../session/roof-window-defaults.ts';
import type { Session } from '../../session/session.ts';
import { windowUi } from '../../session/window-state.ts';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { NewStatusField } from './NewStatus.tsx';

const TITLES = { window: 'Nové okno', door: 'Nové dveře' } as const;

/**
 * Volba střešního typu v nástroji Okno (Rozhodl Code 48, jako Revit / Archicad: o hostiteli rozhoduje typ):
 * přepne na nástroj Střešní okno s tím typem – do stěny se střešní okno vložit nedá.
 */
function toRoofWindow(s: Session, type: string) {
  roofWindowDefaults(s).type = type;
  s.setTool('roofWindow');
  s.toast('Střešní okno jde jen do střechy – klikni do šikmé plochy střechy', 'ok');
}

/** Střešní typy projektu a šablony (hodnota „r:id / klíč“) – jen s přepínačem střešních oken. */
function RoofOptions({ s }: { s: Session }) {
  if (!flag('stresni-okna')) return null;
  const own = Object.values(s.model.windowTypes).filter((t) => t.roof);
  const tpls = ROOF_WINDOW_TEMPLATES.filter((t) => !own.some((o) => o.library?.itemId === t.key));
  return (
    <optgroup label="Střešní okna (do střechy – přepne nástroj)">
      {own.map((t) => (
        <option key={t.id} value={`r:${t.id}`}>
          {t.mark} – {t.name} ({t.width} × {t.height})
        </option>
      ))}
      {tpls.map((t) => (
        <option key={t.key} value={`r:${t.key}`}>
          {t.name} ({t.width} × {t.height})
        </option>
      ))}
    </optgroup>
  );
}

/** Rozbalovač typů projektu a šablon (hodnota „t:id“ / „s:klíč“; „r:…“ = střešní okno, přepne nástroj). */
export function WindowTypeSelect({ s, kind, testid }: { s: Session; kind: WindowKind; testid: string }) {
  const u = windowUi(s);
  const c = u.choice[kind];
  const value = 'typeId' in c ? `t:${c.typeId}` : `s:${c.template}`;
  const types = Object.values(s.model.windowTypes).filter((t) => t.kind === kind && !t.roof);
  const tpls = WINDOW_TEMPLATES.filter((t) => t.kind === kind);
  return (
    <select
      data-testid={testid}
      value={value}
      onChange={(e) => {
        const v = e.currentTarget.value;
        if (v.startsWith('r:')) return toRoofWindow(s, v.slice(2));
        u.choice[kind] = v.startsWith('t:') ? { typeId: v.slice(2) } : { template: v.slice(2) };
        s.changed();
      }}
    >
      {types.length > 0 && (
        <optgroup label="Typy v projektu">
          {types.map((t) => (
            <option key={t.id} value={`t:${t.id}`}>
              {t.mark} – {t.name} ({t.width} × {t.height})
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="Šablony (knihovna)">
        {tpls.map((t) => (
          <option key={t.key} value={`s:${t.key}`}>
            {t.name} ({t.width} × {t.height})
          </option>
        ))}
      </optgroup>
      {kind === 'window' && <RoofOptions s={s} />}
    </select>
  );
}

export function NewWindowInfo({ s, kind }: { s: Session; kind: WindowKind }) {
  const u = windowUi(s);
  const c = u.choice[kind];
  const typeId = 'typeId' in c ? c.typeId : null;
  return (
    <section data-testid="new-window">
      <h2>{TITLES[kind]}</h2>
      <label>
        Typ
        <WindowTypeSelect s={s} kind={kind} testid="new-window-type" />
      </label>
      <label>
        <input
          type="checkbox"
          data-testid="new-window-mirror"
          checked={u.mirror}
          onChange={() => ((u.mirror = !u.mirror), s.changed())}
        />
        Zrcadlit – levé ↔ pravé <kbd>mezerník</kbd>
      </label>
      <p class="hint">
        Otvírá se na stranu stěny, na které je kurzor. Šablona se prvním vložením zkopíruje do projektu jako
        typ.
      </p>
      {typeId && (
        <button data-testid="new-window-edit" onClick={() => openTypeEditor(s, typeId)}>
          Upravit typ v editoru…
        </button>
      )}
      <NewStatusField s={s} />
    </section>
  );
}
