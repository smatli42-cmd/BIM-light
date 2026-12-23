// Pata seznamu dílů schodiště: Přidat díl, Ze vzoru… (skladby z knihovny) a rozložení typu bez skladby.
import {
  freePartId,
  hasAssembly,
  STAIR_ASSEMBLY_LIBRARY,
  typeParts,
  type StairPartKind,
} from '@bim-light/core';
import { Btn } from '../../field-picture/parts.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { Popover } from '../../kit/Popover.tsx';
import { MenuItem } from '../surface-types/parts.tsx';
import { addPart } from './part-rows.ts';
import { send, type P } from './PartList.tsx';
import { pickPart } from './pick-part.ts';

const KINDS: readonly (readonly [StairPartKind, string, string])[] = [
  ['body', 'Těleso', 'deska se stupni'],
  ['stringer', 'Schodnice', 'pod stupni nebo po stranách'],
  ['tread', 'Stupnice', 'nášlap nebo obklad'],
  ['riser', 'Podstupnice', 'čelo stupně'],
  ['member', 'Vřeteno', 'trubka uprostřed točitého ramene'],
];

function Add({ c, t }: P) {
  const parts = typeParts(t);
  const taken = (k: StairPartKind) => k !== 'stringer' && parts.some((p) => p.kind === k && !p.flights);
  const add = (kind: StairPartKind) => {
    const id = freePartId(parts, kind);
    if (send(c, addPart(t, kind, id))?.ok) pickPart(c.s, t.id, id);
  };
  return (
    <Popover
      class="fp-btn"
      testid="part-add"
      button={
        <>
          <Icon name="tpl-plus" size={15} />
          Přidat díl
        </>
      }
    >
      {(close) =>
        KINDS.map(([kind, name, note]) => (
          <MenuItem
            key={kind}
            testid={`part-add-${kind}`}
            icon="tpl-plus"
            label={name}
            note={taken(kind) ? 'na rameni už je' : note}
            disabled={taken(kind)}
            onClick={() => (close(), add(kind))}
          />
        ))
      }
    </Popover>
  );
}

function Library({ c, t }: P) {
  const from = (key: string) => {
    if (c.s.run('stairType.setAssembly', { typeId: t.id, from: key }).ok) pickPart(c.s, t.id, '');
  };
  return (
    <Popover class="fp-btn" testid="part-library" button="Ze vzoru…" panelClass="stt-library">
      {(close) => (
        <>
          {STAIR_ASSEMBLY_LIBRARY.map((a) => (
            <MenuItem
              key={a.key}
              testid={`part-library-${a.key}`}
              icon="layers"
              label={a.name}
              note={a.description}
              disabled={t.assembly?.key === a.key}
              onClick={() => (close(), from(a.key))}
            />
          ))}
          {hasAssembly(t) && (
            <MenuItem
              testid="part-library-none"
              icon="brush"
              label="Bez skladby"
              note="jednoduchá konstrukce podle dlaždic nahoře; vlastní díly se zahodí"
              onClick={() => (close(), from('none'))}
            />
          )}
        </>
      )}
    </Popover>
  );
}

export function PartEnd(p: P) {
  return (
    <div class="lt-end stt-end">
      <Add {...p} />
      <Library {...p} />
      {!hasAssembly(p.t) && (
        <Btn
          testid="part-split"
          title="Stejné rozměry a materiály, ale každý díl jde upravit zvlášť – spodek, uložení, strany"
          onClick={() => void p.c.s.run('stairType.splitParts', { typeId: p.t.id })}
        >
          <Icon name="split" size={14} />
          Rozložit na díly
        </Btn>
      )}
    </div>
  );
}
