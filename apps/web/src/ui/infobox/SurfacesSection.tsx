// Sekce Povrchy vybraného prvku (navrh-povrchove-srafy 6.2, 6.3, 7; P5): vnější plochy (líce stěny, horní
// líc desky, roviny střechy) s materiálem z vrstvy nebo přetřeným, natočením vzoru a tlačítkem Automaticky.
// Data z jádra (elementFaces, pro AI dotaz surface.faces); vše se mění příkazy surface.*. Za přepínačem.
import { elementFaces, faceArea, type Element, type ElementFace } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from './Section.tsx';

/** Název plochy podle klíče (stěna ref / opp, deska top, střecha plane:<i>). */
export function faceLabel(key: string): string {
  if (key === 'ref') return 'Líc u reference';
  if (key === 'opp') return 'Protější líc';
  if (key === 'top') return 'Horní líc';
  const plane = /^plane:(\d+)$/.exec(key);
  return plane ? `Rovina střechy ${Number(plane[1]) + 1}` : key;
}

function FaceRow({ s, el, f }: { s: Session; el: Element; f: ElementFace }) {
  const mats = Object.values(s.model.materials).sort((a, b) => a.name.localeCompare(b.name, 'cs'));
  const layer = f.layerMaterialId ? s.model.materials[f.layerMaterialId]?.name : '—';
  const base = { elementId: el.id, face: f.key };
  const tid = (x: string) => `surface-${f.key.replace(':', '-')}-${x}`;
  return (
    <div class="surface-face" data-testid={tid('row')}>
      <strong>{faceLabel(f.key)}</strong>
      <span class="muted"> · {faceArea(f).toFixed(1)} m²</span>
      <label>
        Materiál
        <select
          data-testid={tid('material')}
          value={f.painted ? (f.materialId ?? '') : ''}
          onChange={(e) => s.run('surface.paint', { ...base, materialId: e.currentTarget.value || null })}
        >
          <option value="">Z vrstvy ({layer})</option>
          {mats.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Natočení vzoru (°)
        <NumberInput
          testid={tid('angle')}
          value={f.override?.angle ?? 0}
          onSet={(angle) => s.run('surface.setPattern', { ...base, angle })}
        />
      </label>
      {f.override && (
        <button
          type="button"
          data-testid={tid('reset')}
          title="Přetření i ukotvení vzoru zpět podle skladby"
          onClick={() => s.run('surface.reset', { ...base, what: 'all' })}
        >
          Automaticky
        </button>
      )}
    </div>
  );
}

/** Povrchy jednoho prvku (stěna, deska, střecha); jinak nic. */
export function SurfacesSection({ s, el }: { s: Session; el: Element | undefined }) {
  if (!flag('povrchove-srafy') || !el) return null;
  const faces = elementFaces(s.model, el);
  if (!faces.length) return null;
  return (
    <Section
      title="Povrchy"
      info="Přetření plochy jiným materiálem a natočení povrchové šrafy (prkna, obklad, tašky). Nemění skladbu."
    >
      {faces.map((f) => (
        <FaceRow key={f.key} s={s} el={el} f={f} />
      ))}
    </Section>
  );
}
