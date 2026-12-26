// Výřezy pracovní desky v půdorysu editoru sestavy (menu nábytku E6): obrys výřezu v soustavě sestavy, ať je vidět, kam
// ho klik vložil a co je pod dřezem a varnou deskou vyříznuté.
import { assemblyAxis, cutoutPolygon, toLocal, type FurnitureAssembly, type Model } from '@bim-light/core';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { editorWorktops } from './worktop-pics.tsx';

export function DeckCutouts({ m, a, at }: { m: Model; a: FurnitureAssembly; at: Place }) {
  const axis = assemblyAxis(m, a);
  if (!axis) return null;
  return (
    <>
      {editorWorktops(m, a).flatMap(({ worktop: w }) =>
        (w.cutouts ?? []).map((c) => (
          <polygon
            key={c.id}
            data-testid="asm-cutout-plan"
            class="d-bd"
            points={cutoutPolygon(c)
              .map((p) => toLocal(axis, p))
              .map((p) => `${at.x + p.x * at.k},${at.y - p.y * at.k}`)
              .join(' ')}
          />
        )),
      )}
    </>
  );
}
