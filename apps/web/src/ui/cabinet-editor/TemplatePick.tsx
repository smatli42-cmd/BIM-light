// Šablona skříně v liště editoru (navrh-editor-skrine 2.6, E3): tlačítko otevře nabídku s obrázky šablon
// (přihrádky, příčky, značky dvířek podle varianty A, zásuvky, tyč); klik = příkaz cabinet.fromTemplate.
import {
  CABINET_TEMPLATES,
  cabinetTemplatePreview,
  type Cabinet,
  type CabinetSpace,
  type CabinetTemplate,
  type GridRect,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';

const H = 64;

/** Značka obsahu přihrádky v obrázku (souřadnice obrázku: y dolů). */
function marks(r: GridRect, p: CabinetSpace, y: (z: number) => number, k: number): string[] {
  const [x0, x1, y0, y1] = [r.x0 * k, r.x1 * k, y(r.z1), y(r.z0)];
  const ym = (y0 + y1) / 2;
  const out: string[] = [];
  if (p.front === 'door') {
    const [h, o] = p.hinge === 'right' ? [x1, x0] : [x0, x1];
    out.push(`M${h} ${y0}L${o} ${ym}L${h} ${y1}`);
  }
  if (p.front === 'doors') {
    const xm = (x0 + x1) / 2;
    out.push(
      `M${xm} ${y0}V${y1}`,
      `M${x0} ${y0}L${xm} ${ym}L${x0} ${y1}`,
      `M${x1} ${y0}L${xm} ${ym}L${x1} ${y1}`,
    );
  }
  if (p.front === 'drawers') {
    const n = p.drawers ?? 3;
    for (let i = 1; i < n; i++) out.push(`M${x0} ${y0 + ((y1 - y0) * i) / n}H${x1}`);
  }
  if (p.rail) out.push(`M${x0 + 2} ${y0 + 4}H${x1 - 2}`);
  return out;
}

export function Thumb({ t }: { t: CabinetTemplate }) {
  const p = cabinetTemplatePreview(t);
  const k = H / Math.max(p.height, p.width * 0.8);
  const y = (z: number) => (p.height - z) * k;
  const d = [
    ...p.bars.map((b) => `M${b.x0 * k} ${y(b.z1)}H${b.x1 * k}V${y(b.z0)}H${b.x0 * k}Z`),
    ...p.spaces.flatMap((s) => marks(s.rect, s.panel, y, k)),
  ];
  return (
    <svg
      width={p.width * k + 2}
      height={p.height * k + 2}
      viewBox={`-1 -1 ${p.width * k + 2} ${p.height * k + 2}`}
    >
      <rect x={0} y={0} width={p.width * k} height={p.height * k} fill="none" stroke="currentColor" />
      <path d={d.join('')} fill="none" stroke="currentColor" stroke-width={0.6} />
    </svg>
  );
}

export function TemplatePick({ s, c }: { s: Session; c: Cabinet }) {
  const [open, setOpen] = useState(false);
  const pick = (key: string) => {
    s.run('cabinet.fromTemplate', { cabinetId: c.id, template: key });
    setOpen(false);
  };
  return (
    <span class="cab-toolgroup cab-templates">
      <IconButton
        icon="cab-template"
        label="Šablona skříně (rozměry a rozdělení – vše jde pak změnit)"
        testid="tb-template"
        pressed={open}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div class="cab-template-menu" role="menu" data-testid="cab-template-menu">
          {CABINET_TEMPLATES.filter((t) => t.key !== 'kitchen-sink' || flag('e4e')).map((t) => (
            <button
              key={t.key}
              type="button"
              role="menuitem"
              data-testid={`cab-template-${t.key}`}
              onClick={() => pick(t.key)}
            >
              <Thumb t={t} />
              <span>{t.name}</span>
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
