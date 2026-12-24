// Sekce Povrchy vybraného prvku (navrh-povrchove-srafy 6.2, 6.3, 7; P5): vnější plochy (líce stěny, horní
// líc desky, roviny střechy) s povrchem z materiálu vrstvy nebo přetřeným, natočením vzoru a Automaticky.
// Data z jádra (elementFaces, pro AI dotaz surface.faces); vše se mění příkazy surface.*. Za přepínačem.
import { elementFaces, faceArea, findAppearance, type Element, type ElementFace } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { AppearancePicker } from '../materials/AppearancePicker.tsx';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from './Section.tsx';

/** Název plochy podle klíče (stěna ref / opp, nižší pás ref:<i>, deska top, střecha plane:<i>). */
export function faceLabel(key: string): string {
  if (key === 'ref') return 'Líc u reference';
  if (key === 'opp') return 'Protější líc';
  if (key === 'top') return 'Horní líc';
  // Nižší výškový pás stěny (ref:0 = nejnižší, sokl); hlavní pás má klíč bez čísla.
  const band = /^(ref|opp):(\d+)$/.exec(key);
  if (band)
    return `${faceLabel(band[1] as string)} – ${band[2] === '0' ? 'sokl' : `pás ${Number(band[2]) + 1}`}`;
  const plane = /^plane:(\d+)$/.exec(key);
  return plane ? `Rovina střechy ${Number(plane[1]) + 1}` : key;
}

function FaceRow({ s, el, f }: { s: Session; el: Element; f: ElementFace }) {
  const mat = f.layerMaterialId ? s.model.materials[f.layerMaterialId] : undefined;
  const own = mat?.appearanceId ? findAppearance(s.model.display, mat.appearanceId)?.name : undefined;
  const base = { elementId: el.id, face: f.key };
  const tid = (x: string) => `surface-${f.key.replace(':', '-')}-${x}`;
  return (
    <div class="surface-face" data-testid={tid('row')}>
      <strong>{faceLabel(f.key)}</strong>
      <span class="muted"> · {faceArea(f).toFixed(1)} m²</span>
      <label>
        Povrch
        <AppearancePicker
          s={s}
          value={f.painted ? f.appearanceId : null}
          none={`Z materiálu (${mat?.name ?? '—'}${own ? `: ${own}` : ''})`}
          testid={tid('appearance')}
          onPick={(appearanceId) => s.run('surface.paint', { ...base, appearanceId })}
        />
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
  if (!el) return null;
  const faces = elementFaces(s.model, el);
  if (!faces.length) return null;
  return (
    <Section
      title="Povrchy"
      info="Přetření plochy povrchem z knihovny a natočení povrchové šrafy (prkna, obklad, tašky). Nemění skladbu ani materiál."
    >
      {faces.map((f) => (
        <FaceRow key={f.key} s={s} el={el} f={f} />
      ))}
    </Section>
  );
}
