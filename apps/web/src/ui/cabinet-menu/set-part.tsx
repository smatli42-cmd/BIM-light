// Nastavit u dílu z knihovny (maketa menu nábytku 5): míry šablony, na čem drží, poloha ke středu, otočení, zrcadlení,
// počet pod sebou s roztečí a materiály.
import { faceExtent, typeTemplate, type FaceMount, type Item } from '@bim-light/core';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { Num, Select } from '../cabinet-panel/fields.tsx';
import { columnOf, setColumn } from '../item-place/column.ts';
import { HolderFields } from '../item-place/HolderFields.tsx';
import { MaterialRow } from '../item-place/MaterialRow.tsx';
import { takeAgain } from '../item-place/take.ts';
import type { MenuCtx } from './ctx.ts';
import { Act, Section, Stepper } from './parts.tsx';
import { holdOn, setMount, Turn, Twin } from './set-item.tsx';
import { setItem } from './set-item-look.tsx';

type P = { x: MenuCtx; it: Item; mount: FaceMount };
const round = (v: number) => Math.round(v * 10) / 10;

/** Míry z šablony dílu; volby jako výběr. */
export function PartSizes({ x, it }: Pick<P, 'x' | 'it'>) {
  const type = x.s.model.itemTypes[it.typeId];
  if (!type) return null;
  const t = typeTemplate(x.s.model, type);
  return (
    <Section title="Míry">
      <div class="cp-row3 cm-vic">
        {t.params.map((p) => {
          const v = it.params[p.key] ?? p.default;
          const testid = `cm-item-${p.key}`;
          if (p.options)
            return (
              <Select
                key={p.key}
                label={p.label}
                testid={testid}
                value={String(v)}
                items={p.options.map((o) => [String(o), String(o)] as const)}
                on={(o) => void setItem(x, it, { [p.key]: typeof p.default === 'number' ? Number(o) : o })}
              />
            );
          if (typeof v !== 'number') return null;
          return (
            <Num
              key={p.key}
              label={p.label}
              testid={testid}
              unit={p.unit ?? 'mm'}
              of={it.id}
              value={v}
              on={(n) => setItem(x, it, { [p.key]: n })}
            />
          );
        })}
      </div>
    </Section>
  );
}

function Spot({ x, it, mount }: P) {
  const e = faceExtent(x.s.model, it, mount);
  if (!e) return null;
  const put = (u: number, v: number) => setMount(x, it, { kind: 'face', u, v, angle: mount.angle });
  return (
    <Section title="Poloha na ploše">
      <div class="cp-row2">
        <Num
          label="Od levé hrany"
          testid="cm-item-left"
          of={it.id}
          value={round(e.flip ? e.u1 - mount.u : mount.u - e.u0)}
          on={(d) => put(e.flip ? e.u1 - d : e.u0 + d, mount.v)}
        />
        <Num
          label="Od horní hrany"
          testid="cm-item-top"
          of={it.id}
          value={round(e.v1 - mount.v)}
          on={(d) => put(mount.u, e.v1 - d)}
        />
      </div>
    </Section>
  );
}

function Count({ x, it, mount }: P) {
  const { s } = x;
  const col = columnOf(s.model, it, mount);
  const board = 'board' in mount.host ? mount.host.board : null;
  const door = board && s.model.cabinets[board[0]]?.boards.find((b) => b.id === board[1])?.role === 'door';
  return (
    <Section title="Počet">
      <div class="cp-row3">
        <Stepper
          label="Pod sebou"
          testid="cm-item-rows"
          value={col.count}
          min={1}
          max={Math.max(col.count, col.max)}
          on={(n) => setColumn(s, it, mount, n, col.pitch)}
        />
        <Num
          label="Rozteč"
          testid="cm-item-pitch"
          of={it.id}
          value={col.pitch}
          rule="positive"
          on={(v) =>
            col.count > 1
              ? setColumn(s, it, mount, col.count, v)
              : s.toast('Rozteč platí od dvou kusů pod sebou.', 'bad')
          }
        />
        <Twin x={x} it={it} label={door ? 'Druhé dveře' : 'Podle osy'} />
      </div>
    </Section>
  );
}

export function SetPart(p: P) {
  const { x, it, mount } = p;
  const { s, c } = x;
  const type = s.model.itemTypes[it.typeId];
  const roles = type ? typeTemplate(s.model, type).roles : [];
  return (
    <>
      <PartSizes {...p} />
      <HolderFields s={s} c={c} face={mount} on={holdOn(x, it, mount.angle)} />
      <Spot {...p} />
      <Turn {...p}>
        <div class="cm-f">
          <span>&nbsp;</span>
          <Act
            full
            testid="cm-item-mirror"
            on={it.mirrored}
            run={() => void s.run('item.update', { itemId: it.id, mirrored: !it.mirrored })}
          >
            Zrcadlit
          </Act>
        </div>
      </Turn>
      <Count {...p} />
      <div>
        {roles.map((r) => (
          <MaterialRow
            key={r.key}
            s={s}
            testid={`cm-item-material-${r.key}`}
            label={roles.length > 1 ? r.label : 'Materiál'}
            value={type?.materials[r.key]}
            on={(id) => s.run('item.update', { itemId: it.id, materials: { [r.key]: id } })}
          />
        ))}
      </div>
      <div class="cm-tlac">
        <Act testid="cm-item-move" run={() => takeAgain(s, c, it)}>
          Přesunout jinam
        </Act>
        <Act testid="cm-item-swap" run={() => openMenuPage(s, c, 'aidily', 'pridat')}>
          Vyměnit
        </Act>
        <Act testid="cm-item-words" run={() => openMenuPage(s, c, 'novyDil', 'pridat')}>
          Upravit slovy
        </Act>
      </div>
    </>
  );
}
