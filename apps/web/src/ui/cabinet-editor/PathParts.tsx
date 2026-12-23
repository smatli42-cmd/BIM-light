// Ohýbané desky a lamely v editoru skříně (atyp A3d, přepínač a3d): seznam ohýbaných desek s kusy (R, délky
// obou líců, hlášky), volby druhu ohybu a celého pásu, Nakreslit dráhu… (okno Editoru 2D), + Podle obrysu
// vodorovného dílce s odsazením; lamelové obklady s počtem, roztečí a rozmístěním (pevná rozteč / počet /
// největší rozteč, zarovnání). Model mění jen příkazy z registru (AI má tytéž).
import {
  BEND_KINDS,
  BEND_NAMES,
  bentPieces,
  boardOutlineEdges,
  slatLayoutOf,
  SLAT_JUSTIFY,
  SLAT_LAYOUT_KINDS,
  type BentBoard,
  type Cabinet,
  type SlatClad,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { editBentPath, profileParam, TEMPLATE_KEY } from '../../session/board-shape.ts';
import type { Session } from '../../session/session.ts';
import { Num, Pick } from '../stair/StairFields.tsx';
import { profileItems } from './BoardShape.tsx';

const mm = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const BEND_ITEMS = BEND_KINDS.map((k) => [k, BEND_NAMES[k]] as [string, string]);
const LAYOUT_NAMES = { pitch: 'pevná rozteč', count: 'pevný počet', maxPitch: 'největší rozteč' } as const;
const JUSTIFY_NAMES = { start: 'od začátku', center: 'na střed', end: 'od konce' } as const;

function Bent({ s, c, b }: { s: Session; c: Cabinet; b: BentBoard }) {
  const set = (p: Record<string, unknown>) =>
    s.run('cabinet.setBentBoard', { cabinetId: c.id, id: b.id, ...p });
  const pieces = bentPieces(c, b);
  return (
    <li data-testid={`bent-${b.id}`}>
      <div>
        {b.name}
        {b.follow ? ' · podle obrysu' : ''}
      </div>
      <ul class="plain-list" data-testid={`bent-pieces-${b.id}`}>
        {pieces.map((p) => (
          <li key={p.index}>
            {p.kind === 'bent' ? 'ohýbaný' : 'rovný'} {mm(p.length)}
            {p.radius !== null ? ` · R ${mm(p.radius)} / ${p.angle}°` : ''}
            {p.kind === 'bent' ? ` · líce ${mm(p.outer)} / ${mm(p.inner)}` : ''}
            {p.warnings.map((w) => (
              <div key={w} class="warn" data-testid="bent-warning">
                {w}
              </div>
            ))}
          </li>
        ))}
      </ul>
      <Num label="Spodek" testid={`bent-z-${b.id}`} value={b.z} on={(z) => set({ z })} />
      <Num label="Výška" testid={`bent-height-${b.id}`} value={b.height} on={(height) => set({ height })} />
      <Pick
        label="Ohyb"
        testid={`bent-kind-${b.id}`}
        value={b.bend.kind}
        items={BEND_ITEMS}
        on={(kind) => set({ bend: { kind } })}
      />
      <label>
        <input
          type="checkbox"
          data-testid={`bent-split-${b.id}`}
          checked={b.split === 'none'}
          onChange={(e) => set({ split: e.currentTarget.checked ? 'none' : 'tangent' })}
        />{' '}
        Celý pás ohýbaný
      </label>
      <button data-testid={`bent-path-${b.id}`} onClick={() => editBentPath(s, c.id, b.id)}>
        Nakreslit dráhu…
      </button>{' '}
      <button
        data-testid={`bent-delete-${b.id}`}
        onClick={() => s.run('cabinet.deleteBentBoard', { cabinetId: c.id, id: b.id })}
      >
        Smazat
      </button>
    </li>
  );
}

/** + Ohýbaná deska podle obrysu vodorovného dílce (úsek hran from–to, odsazení). */
function AddBent({ s, c }: { s: Session; c: Cabinet }) {
  const flats = c.boards.filter((b) => b.orientation === 'flat');
  const [picked, setBoard] = useState(flats.at(-1)?.id ?? '');
  const board = flats.find((b) => b.id === picked) ?? flats.at(-1);
  const boardId = board?.id ?? '';
  const edges = board ? boardOutlineEdges(board) : [];
  const arc = Math.max(
    0,
    edges.findIndex((e) => e.bulge > 0),
  );
  const [from, setFrom] = useState(String(Math.max(0, arc - 1)));
  const [to, setTo] = useState(String(Math.min(edges.length - 1, arc + 1)));
  const [offset, setOffset] = useState(25);
  if (!flats.length) return null;
  const edgeItems = edges.map(
    (e) => [String(e.index), `${e.index}: ${e.name} ${mm(e.length)}`] as [string, string],
  );
  const add = () =>
    s.run('cabinet.addBentBoard', {
      cabinetId: c.id,
      follow: { boardId, from: Number(from), to: Number(to), offset },
      name: 'ohýbaná deska',
    });
  return (
    <div data-testid="bent-new">
      <Pick
        label="Podle dílce"
        testid="bent-new-board"
        value={boardId}
        items={flats.map((b) => [b.id, b.name] as [string, string])}
        on={setBoard}
      />
      <Pick label="Od hrany" testid="bent-new-from" value={from} items={edgeItems} on={setFrom} />
      <Pick label="Po hranu" testid="bent-new-to" value={to} items={edgeItems} on={setTo} />
      <Num label="Odsazení" testid="bent-new-offset" value={offset} on={setOffset} />
      <button data-testid="bent-add" onClick={add}>
        + Ohýbaná deska podle obrysu
      </button>
    </div>
  );
}

function Slats({ s, c, x }: { s: Session; c: Cabinet; x: SlatClad }) {
  const set = (p: Record<string, unknown>) => s.run('cabinet.setSlats', { cabinetId: c.id, id: x.id, ...p });
  const r = slatLayoutOf(s.model, c, x);
  const kinds = SLAT_LAYOUT_KINDS.map((k) => [k, LAYOUT_NAMES[k]] as [string, string]);
  const just = SLAT_JUSTIFY.map((k) => [k, JUSTIFY_NAMES[k]] as [string, string]);
  return (
    <li data-testid={`slats-${x.id}`}>
      <div data-testid={`slats-info-${x.id}`}>
        {x.name}: {r?.positions.length ?? 0} × {mm(x.height)} · rozteč {r?.pitch ?? 0}
        {r?.warnings.map((w) => (
          <div key={w} class="warn" data-testid="slats-warning">
            {w}
          </div>
        ))}
      </div>
      <Pick
        label="Rozmístění"
        testid={`slats-kind-${x.id}`}
        value={x.layout.kind}
        items={kinds}
        on={(kind) => set({ layout: { kind } })}
      />
      <Num
        label={x.layout.kind === 'count' ? 'Počet' : 'Rozteč'}
        testid={`slats-value-${x.id}`}
        value={x.layout.value}
        on={(value) => set({ layout: { value } })}
      />
      {x.layout.kind === 'pitch' && (
        <Pick
          label="Zarovnání"
          testid={`slats-justify-${x.id}`}
          value={x.layout.justify}
          items={just}
          on={(justify) => set({ layout: { justify } })}
        />
      )}
      <button
        data-testid={`slats-delete-${x.id}`}
        onClick={() => s.run('cabinet.deleteSlats', { cabinetId: c.id, id: x.id })}
      >
        Smazat
      </button>
    </li>
  );
}

/** + Lamely na ohýbanou desku nebo líc svislého dílce, profil z knihovny (šablony lamel). */
function AddSlats({ s, c }: { s: Session; c: Cabinet }) {
  const hosts: [string, string][] = [
    ...(c.bentBoards ?? []).map((b) => [`bent:${b.id}`, b.name] as [string, string]),
    ...c.boards
      .filter((b) => b.orientation !== 'flat')
      .map((b) => [`board:${b.id}`, `${b.name} (přední líc)`] as [string, string]),
  ];
  const profiles = profileItems(s, ['lamela-27x13', 'lamela-40x20', 'pulkulata-30']);
  const [picked, setHost] = useState(hosts[0]?.[0] ?? '');
  // Předvolený dílec mohl mezitím zmizet.
  const host = hosts.some(([k]) => k === picked) ? picked : (hosts[0]?.[0] ?? '');
  const [key, setKey] = useState(
    profiles.find(([, n]) => n.startsWith('Lamela 27'))?.[0] ?? `${TEMPLATE_KEY}lamela-27x13`,
  );
  if (!hosts.length) return null;
  const add = () => {
    const [kind, id] = host.split(':');
    s.run('cabinet.addSlats', {
      cabinetId: c.id,
      host: kind === 'bent' ? { kind, id } : { kind: 'board', id, face: 'front' },
      ...profileParam(key),
    });
  };
  return (
    <div data-testid="slats-new">
      <Pick label="Na" testid="slats-new-host" value={host} items={hosts} on={setHost} />
      <Pick label="Profil" testid="slats-new-profile" value={key} items={profiles} on={setKey} />
      <button data-testid="slats-add" onClick={add}>
        + Lamely
      </button>
    </div>
  );
}

export function PathParts({ s, c }: { s: Session; c: Cabinet }) {
  return (
    <div data-testid="path-parts">
      <h4>Ohýbané desky a lamely</h4>
      <ul class="plain-list">
        {(c.bentBoards ?? []).map((b) => (
          <Bent key={b.id} s={s} c={c} b={b} />
        ))}
      </ul>
      <AddBent s={s} c={c} />
      <ul class="plain-list">
        {(c.slatClads ?? []).map((x) => (
          <Slats key={x.id} s={s} c={c} x={x} />
        ))}
      </ul>
      <AddSlats s={s} c={c} />
    </div>
  );
}
