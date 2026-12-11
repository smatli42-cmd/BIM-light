// Panel Knihovna šraf: mřížka náhledů 40 kreslicích šraf v pořadí z arditu a modelových povrchů (mm
// skutečnosti, navrh-povrchove-srafy 4.1), přepínač barvy náhledu.
// Slouží k porovnání vzhledu s arditem (vzhled je návrh podle názvu).
import { HATCH_LIBRARY, mixColor } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { HatchSwatch } from './HatchSwatch.tsx';
import { hatchSize } from './materials/SurfaceHatchField.tsx';
import { flag } from '../flags.ts';

export function HatchLibrary() {
  // Povrchové (modelové) šrafy jen s přepínačem povrchove-srafy.
  const hatches = HATCH_LIBRARY.filter((h) => h.units !== 'model' || flag('povrchove-srafy'));
  const [color, setColor] = useState('#000000');
  const fill = color === '#000000' ? '#ffffff' : mixColor(color, 255, 0.65);
  return (
    <section data-testid="hatch-library">
      <h2>Knihovna šraf · {hatches.length}</h2>
      <label>
        Barva náhledu
        <input type="color" value={color} onInput={(e) => setColor(e.currentTarget.value)} />
      </label>
      <div class="hatch-grid">
        {hatches.map((h) => (
          <figure key={h.id} data-testid="hatch-item" title={h.variantOf ? `varianta: ${h.variantOf}` : h.id}>
            <HatchSwatch hatch={h} lines={color} fill={fill} />
            <figcaption>
              {h.order}. {h.name}
              {h.units === 'model' && <span class="muted"> · {hatchSize(h)}</span>}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
