// Vlastní varianta ikony v galerii ikon (připomínka uživatele 2026-12-01): vložení SVG textem nebo ze
// souboru, náhled ve všech velikostech světle i tmavě a upozornění podle pravidel stylu (koncepce rozhraní 6a).
import { useState } from 'preact/hooks';
import { IconShapes } from '../ui/icons/Icon.tsx';
import { svgToShapes } from '../ui/icons/icon-check.ts';

const SAMPLE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">\n  <path d="M3 8h18v8H3z" />\n</svg>';

/** Náhled tvarů v 16 / 24 / 48 px, světle i tmavě (nezávisle na motivu galerie). */
export function PreviewBoth({ shapes }: { shapes: readonly string[] }) {
  return (
    <div class="ig-preview-both">
      {(['light', 'dark'] as const).map((t) => (
        <div key={t} class={`ig-preview ${t}`}>
          {[16, 24, 48].map((px) => (
            <IconShapes key={px} shapes={shapes} size={px} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Soubor .svg přečtený v prohlížeči (jen text; nic se neukládá mimo nastavení galerie). */
function SvgFileInput({ onText }: { onText: (t: string) => void }) {
  return (
    <label class="muted">
      Soubor .svg:{' '}
      <input
        type="file"
        accept=".svg,image/svg+xml"
        onChange={(e) => void (e.currentTarget as HTMLInputElement).files?.[0]?.text().then(onText)}
      />
    </label>
  );
}

export function CustomIconForm(props: {
  title: string;
  initial: string;
  onSave: (svg: string) => void;
  onCancel: () => void;
}) {
  const [svg, setSvg] = useState(props.initial);
  const { shapes, warnings } = svg.trim() ? svgToShapes(svg) : { shapes: [], warnings: [] };
  return (
    <div class="ig-custom-form panel" data-testid="custom-icon-form">
      <strong>Vlastní ikona – {props.title}</strong>
      <span class="muted">
        Vlož SVG (mřížka 24 × 24, čáry bez výplní, barva currentColor) nebo vyber soubor .svg. Převezmou se
        jen čáry; barvu a tloušťku dá program.
      </span>
      <textarea
        data-testid="custom-icon-svg"
        rows={6}
        placeholder={SAMPLE}
        value={svg}
        onInput={(e) => setSvg((e.currentTarget as HTMLTextAreaElement).value)}
      />
      <SvgFileInput onText={setSvg} />
      {shapes.length > 0 && <PreviewBoth shapes={shapes} />}
      {warnings.length > 0 && (
        <ul class="ig-warnings" data-testid="custom-icon-warnings">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      <div class="ig-form-buttons">
        <button
          class="primary"
          data-testid="custom-icon-save"
          disabled={shapes.length === 0}
          onClick={() => props.onSave(svg)}
        >
          Použít jako vlastní
        </button>
        <button onClick={props.onCancel}>Zrušit</button>
      </div>
    </div>
  );
}
