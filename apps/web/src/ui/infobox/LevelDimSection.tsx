// Vybraná výšková kóta v řezu (ČSN 01 3420; vzor uživatele 2026-11-30 – šipka s odkazovou čarou): hodnota
// z modelu, na co ukazuje, tvar značky (praporek / šipka), strana ramene šipky, absolutní, pod hranou, zámek.
// Rozděleno z LevelDimInfo.tsx (základ 33). Mění jen příkazy levelDim.update.
import { levelDimSymbol, openingName, type LevelDimension, type LevelMarker } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from './Section.tsx';

export function Check(p: { label: string; testid: string; checked: boolean; onSet: (v: boolean) => void }) {
  return (
    <label class="check">
      <input
        type="checkbox"
        data-testid={p.testid}
        checked={p.checked}
        onChange={(e) => p.onSet(e.currentTarget.checked)}
      />
      {p.label}
    </label>
  );
}

/** Tvar značky výškové kóty v řezu: praporek (ČSN 01 3420), nebo šipka s odkazovou čarou (detaily). */
export function SectionMarkerSelect(p: {
  value: LevelMarker;
  testid: string;
  onPick: (m: LevelMarker) => void;
}) {
  return (
    <label>
      Tvar v řezu
      <select
        data-testid={p.testid}
        value={p.value}
        onChange={(e) => p.onPick(e.currentTarget.value as LevelMarker)}
      >
        <option value="flag">praporek (ČSN 01 3420)</option>
        <option value="arrow">šipka s odkazovou čarou (detail)</option>
      </select>
    </label>
  );
}

const BOARD_EDGE = { top: 'horní hrana', bottom: 'spodní hrana', axis: 'osa', point: 'bod obrysu' } as const;
function opName(s: Session, id: string): string {
  const o = s.model.openings[id];
  const t = o?.fill ? s.model.windowTypes[o.fill.typeId] : undefined;
  return o ? `${openingName(s.model, o)}${t ? ` ${t.mark}` : ''}` : '?';
}

export function refLabel(s: Session, ref: LevelDimension['ref']): string {
  if (ref.kind === 'layer') {
    const el = s.model.elements[ref.elementId];
    return `${ref.boundary === 0 ? 'horní líc' : `hranice vrstev ${ref.boundary}`} – ${el?.category === 'roof' ? 'střecha' : 'deska'}`;
  }
  if (ref.kind === 'terrain') return 'terén (zadaná výška)';
  if (ref.kind === 'ground') return 'rostlý terén v místě kóty';
  if (ref.kind === 'terrainMark')
    return `${ref.which === 'ut' ? 'upravený' : 'rostlý'} terén – kóta terénu z půdorysu`;
  if (ref.kind === 'ceiling')
    return (
      { floor: 'podlaha pod podhledem', structure: 'strop nad podhledem' }[ref.level] ?? 'spodní líc podhledu'
    );
  if (ref.kind === 'ceilingDetail') return 'kaslík podhledu';
  if (ref.kind === 'storey') return `úroveň podlaží ${s.model.storeys[ref.storeyId]?.name ?? '?'}`;
  if (ref.kind === 'draft') return `bod ${ref.vertex + 1} – 2D kresba`;
  if (ref.kind === 'opening')
    return `${ref.edge === 'sill' ? 'parapet' : 'nadpraží'} – ${opName(s, ref.openingId)}`;
  if (ref.kind === 'stair') return `${ref.rough ? 'hrubá' : 'čistá'} úroveň podesty – schodiště`;
  if (ref.kind === 'board')
    return `${BOARD_EDGE[ref.edge]} dílce – skříň ${s.model.cabinets[ref.cabinetId]?.mark ?? ''}`;
  if (s.model.beamBoxes[ref.elementId]) return 'dno – kaslík na trám';
  const el = s.model.elements[ref.elementId];
  if (el?.category === 'roof')
    return ref.edge === 'top' ? 'hřeben – střecha' : 'nejnižší hrana okapu – střecha';
  const what = el?.category === 'slab' ? 'deska' : el?.category === 'beam' ? 'trám' : 'stěna';
  return `${ref.edge === 'top' ? 'horní' : 'spodní'} hrana – ${what}`;
}

export function SectionLevelDim({ s, d }: { s: Session; d: LevelDimension }) {
  const upd = (patch: Record<string, unknown>) => s.run('levelDim.update', { levelDimId: d.id, ...patch });
  const sec = s.model.sections[d.sectionId];
  const sym = sec ? levelDimSymbol(s.model, sec, d) : null;
  const text = sym?.text ?? '–';
  const arrow = d.marker === 'arrow';
  return (
    <Section title="Výšková kóta" info="Hodnota se počítá z modelu – po změně výšky prvku se přepočítá.">
      <div class="ib-row">
        <span class="muted">Hodnota</span>
        <strong data-testid="level-value">{text}</strong>
      </div>
      <div class="ib-row">
        <span class="muted">Kótuje</span>
        <span>{refLabel(s, d.ref)}</span>
      </div>
      <SectionMarkerSelect
        value={d.marker ?? 'flag'}
        testid="level-section-marker"
        onPick={(marker) => upd({ marker })}
      />
      {arrow && (
        <label>
          Strana ramene
          <select
            data-testid="level-side"
            value={d.side ?? 'right'}
            onChange={(e) => upd({ side: e.currentTarget.value })}
          >
            <option value="right">vpravo</option>
            <option value="left">vlevo</option>
          </select>
        </label>
      )}
      <Check
        label="Absolutní (m n. m. Bpv)"
        testid="level-absolute"
        checked={d.absolute}
        onSet={(v) => upd({ absolute: v })}
      />
      <Check
        label={arrow ? 'Šipka pod hranou (hrotem nahoru)' : 'Praporek pod hranou'}
        testid="level-below"
        checked={d.below}
        onSet={(v) => upd({ below: v })}
      />
      <Check label="Zamknout" testid="level-locked" checked={d.locked} onSet={(v) => upd({ locked: v })} />
    </Section>
  );
}
