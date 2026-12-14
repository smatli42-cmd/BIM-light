// Info box místnosti › Povrchy › Plocha povrchu: díl dělení plochy vybraný klikem ve výkresu obkladu (návrh
// dělení ploch 3.3; Revit Split Face / Divide Parts) – typ, m², Rozdělit svisle / vodorovně / šikmo / n × m, Sloučit
// (Shift+klik přidá díl), Zrušit dělení dílu. Stejné příkazy jako nástroj Dělit, menu pravého tlačítka a AI.
import { divisionFor, faceKey, roomSurfaces, type Room } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import {
  divideFree,
  dividePart,
  gridPart,
  mergeSelected,
  selectedParts,
  unmergeSelected,
} from '../room-elevation/part-actions.ts';
import { freeBlockedOn } from '../room-elevation/ElevationTools.tsx';
import { TypeSelect, WALL_KINDS } from './CoveringZones.tsx';

const m2 = (mm2: number) => (mm2 / 1e6).toFixed(2).replace('.', ',');

/** Mřížka n × m: počet sloupců a řad a tlačítko. */
function Grid({ s }: { s: Session }) {
  const [cols, setCols] = useState(2);
  const [rows, setRows] = useState(2);
  const num = (v: number, set: (n: number) => void, testid: string) => (
    <input
      type="number"
      min={1}
      max={20}
      class="ib-small"
      data-testid={testid}
      value={v}
      onChange={(e) => set(Math.max(1, Math.min(20, Number(e.currentTarget.value) || 1)))}
    />
  );
  return (
    <span class="ib-zone-top" title="Rozdělí díl na stejná pole (sloupce × řady); každé pole je díl">
      {num(cols, setCols, 'covering-part-cols')}×{num(rows, setRows, 'covering-part-rows')}
      <button data-testid="covering-part-grid" onClick={() => gridPart(s, cols, rows)}>
        n × m
      </button>
    </span>
  );
}

/** Řádek Rozdělit: Svisle · Vodorovně · Šikmo (na oblouku neaktivní s důvodem) · n × m. */
function SplitRow({ s }: { s: Session }) {
  const blocked = freeBlockedOn(s);
  return (
    <div class="ib-row" title="Rozdělí díl v polovině; čáru pak dotáhněte ve výkresu (přichytí se)">
      <span class="muted">Rozdělit</span>
      <button data-testid="covering-part-v" onClick={() => dividePart(s, 'v')}>
        Svisle
      </button>
      <button data-testid="covering-part-h" onClick={() => dividePart(s, 'h')}>
        Vodorovně
      </button>
      <button
        data-testid="covering-part-free"
        disabled={!!blocked}
        title={
          blocked ?? 'Šikmá čára: zapne Dělit šikmo – ve výkresu klikni dva body (délka číslem, Tab = úhel)'
        }
        onClick={() => divideFree(s)}
      >
        Šikmo
      </button>
      <Grid s={s} />
    </div>
  );
}

export function RegionPick({ s, r }: { s: Session; r: Room }) {
  const x = selectedParts(s);
  if (!x || x.face.roomId !== r.id) return null;
  const { face, ids } = x;
  const part = divisionFor(r, face.wallId, face.side).parts.find((p) => p.id === ids[0]);
  if (!part) return null;
  const area = roomSurfaces(s.model, r)
    .filter((t) => t.wallId === face.wallId && t.side === face.side && t.region && ids.includes(t.region))
    .reduce((sum, t) => sum + t.area, 0);
  const surface = faceKey(face.wallId, face.side);
  const setType = (typeId: string | null) =>
    s.run('covering.setPart', { roomId: r.id, surface, partId: part.id, typeId });
  return (
    <div class="ib-face" data-testid="covering-region-pick">
      <div class="ib-row">
        <strong>{ids.length > 1 ? `Díly ${ids.join(', ')}` : `Díl ${part.id}`}</strong>
        <span class="muted" data-testid="covering-part-area">
          {m2(area)} m² · vlastní spárořez
        </span>
      </div>
      <TypeSelect
        s={s}
        value={part.typeId}
        kinds={WALL_KINDS}
        testid="covering-region-type"
        onSet={setType}
      />
      <SplitRow s={s} />
      <div class="ib-row">
        <button
          data-testid="covering-part-merge"
          disabled={ids.length < 2}
          title="Sloučí vybrané díly do jednoho (i do L, U); Shift+klik ve výkresu přidá díl; jen díly se společnou hranou"
          onClick={() => mergeSelected(s)}
        >
          Sloučit
        </button>
        <button
          data-testid="covering-region-delete"
          title="Zruší dělení dílu (Delete ve výkresu): plocha se vrátí zónám a sousedům"
          onClick={() => unmergeSelected(s)}
        >
          Zrušit dělení dílu
        </button>
      </div>
    </div>
  );
}
