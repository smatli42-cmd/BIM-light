// Info box místnosti – sekce Povrchy (prvky stavby 9, základ 14; podle principu Arditu): zóny stěn celé
// místnosti, podlaha, strop, plochy po typech úprav a spárořez podlahy. Úpravy jedné stěny (vlastní zóny,
// díly, počátky) jsou v okně výkresu obkladu (návrh ovládání výkresu obkladu VO2). Vše příkazy covering.* (i pro AI); plochy počítá jádro (roomSurfaces).
import { NO_ZONES, roomSurfaces, type CoveringSurface, type Model, type Room } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { CoveringTiles } from './CoveringTiles.tsx';
import { CoveringDrawing, openOrCreate } from './CoveringDrawing.tsx';
import { CoveringWarnings } from './CoveringWarnings.tsx';
import { CEILING_KINDS, FLOOR_KINDS, TypeSelect, ZoneEditor } from './CoveringZones.tsx';
import { Section } from './Section.tsx';
import { OverridesNote } from './CoveringZonePick.tsx';
import { FloorDivide } from './FloorDivide.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { COVERINGS_TAB } from '../type-editor/CoveringTypes.tsx';

const dec = (v: number, d: number) => v.toFixed(d).replace('.', ',');

/**
 * Vybraný líc stěny (klik u líce v půdorysu): zóny, díly a spárořez stěny se upravují ve výkresu obkladu
 * (návrh ovládání výkresu obkladu, odpověď uživatele 2026-12-08); tady jen odkaz (Pohled na stěnu níže).
 */
function FaceHint({ s, r }: { s: Session; r: Room }) {
  const f = s.selection.face;
  if (!f || f.roomId !== r.id)
    return <p class="muted">Jednu stěnu nastavíte jinak: klikněte uvnitř místnosti kousek od jejího líce.</p>;
  return (
    <div class="ib-row" data-testid="covering-face-hint">
      <span class="muted">Vybraná stěna: zóny, díly a spárořez stěny jsou ve výkresu obkladu.</span>
      <button
        data-testid="covering-face-edit"
        title="Otevře (nebo založí) výkres obkladu celé místnosti; ovládání stěny je v panelu vpravo v okně"
        onClick={() => openOrCreate(s, r)}
      >
        Upravit ve výkresu obkladu
      </button>
    </div>
  );
}

/** Součty ploch po typech (m²). */
function Totals({ m, list }: { m: Model; list: readonly CoveringSurface[] }) {
  const sums = new Map<string, number>();
  for (const x of list) {
    const name = x.typeId ? (m.coveringTypes[x.typeId]?.name ?? '?') : 'bez úpravy';
    sums.set(name, (sums.get(name) ?? 0) + x.area);
  }
  return (
    <div data-testid="covering-totals">
      {[...sums].map(([name, a]) => (
        <div class="ib-row" key={name}>
          <span class="muted">{name}</span>
          <strong>{dec(a / 1e6, 2)} m²</strong>
        </div>
      ))}
    </div>
  );
}

/** Otevře okno typů úprav na typu podlahy (nebo první zóny stěn). */
function TypesButton({ s, r }: { s: Session; r: Room }) {
  const c = r.coverings ?? {};
  return (
    <button
      data-testid="covering-types-open"
      title="Okno typů úprav: formát, spára, vazba, natočení, kazetový podhled"
      onClick={() => openTypeEditor(s, c.floor ?? c.wallZones?.[0]?.typeId ?? COVERINGS_TAB)}
    >
      Typy úprav…
    </button>
  );
}

export function CoveringSection({ s, r }: { s: Session; r: Room }) {
  const c = r.coverings ?? {};
  const list = roomSurfaces(s.model, r);
  const assign = (place: 'floor' | 'ceiling', typeId: string | null) =>
    s.run('covering.assign', { roomId: r.id, place, typeId });
  return (
    <Section
      title="Povrchy"
      testid="covering"
      info="Úpravy povrchů (malba, obklad, dlažba…) nemají tloušťku – jádrová omítka a nášlapná vrstva s tloušťkou patří do skladby stěny / podlahy, úprava určí vzhled a kladení. Stěny mají výškové zóny od podlahy; plochy se počítají z modelu – otvory se odečtou, ostění přičte."
    >
      <CoveringWarnings s={s} r={r} />
      <label>
        Podlaha
        <TypeSelect
          s={s}
          value={c.floor ?? null}
          kinds={FLOOR_KINDS}
          testid="covering-floor"
          onSet={(v) => assign('floor', v)}
        />
      </label>
      <FloorDivide s={s} r={r} />
      <span class="muted">Stěny – zóny místnosti (odspodu)</span>
      <ZoneEditor
        s={s}
        zones={c.wallZones ?? NO_ZONES}
        testid="covering-zones"
        onSet={(zones) => s.run('covering.setZones', { roomId: r.id, zones })}
      />
      <OverridesNote s={s} r={r} />
      <FaceHint s={s} r={r} />
      <label>
        Strop
        <TypeSelect
          s={s}
          value={c.ceiling ?? null}
          kinds={CEILING_KINDS}
          testid="covering-ceiling"
          onSet={(v) => assign('ceiling', v)}
        />
      </label>
      <TypesButton s={s} r={r} />
      <Totals m={s.model} list={list} />
      <CoveringTiles s={s} r={r} />
      <CoveringDrawing s={s} r={r} />
    </Section>
  );
}
