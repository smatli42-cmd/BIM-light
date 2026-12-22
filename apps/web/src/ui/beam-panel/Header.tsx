// Hlava panelu trámů a pruhy pod ní (maketa panelu trámů, část 1 a pravidlo 8): obrázek a název prvku, vazba na
// generátor krovu se zámkem ruční úpravy, upozornění na trám mimo podlaží; u více trámů rozpad podle prvků.
import {
  BEAM_ROLE_NAMES,
  BEAM_ROLES,
  beamOffStorey,
  beamPosition,
  storeyElevationFromSlabBelow,
  type Beam,
  type BeamRole,
} from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { openFrameDialog } from '../../session/frame-dialog.ts';
import type { Session } from '../../session/session.ts';
import { dec1 } from '../field-picture/drawing.ts';
import { Btn, LinkBtn, Strip } from '../field-picture/parts.tsx';
import { Icon } from '../icons/Icon.tsx';
import { Thumb } from './RoleGrid.tsx';
import { GroupBtn } from './sections-view.tsx';

export function Head(p: { role: BeamRole | null; title: string; children: ComponentChildren }) {
  return (
    <div class="fp-head">
      <span class={`fp-head-pic${p.role ? '' : ' ico'}`}>
        {p.role ? <Thumb role={p.role} w={50} h={40} /> : <Icon name="tpl" size={20} />}
      </span>
      <div>
        <h4 data-testid="infobox-title">{p.title}</h4>
        <small data-testid="infobox-sub">{p.children}</small>
      </div>
    </div>
  );
}

/** Kolik trámů kterého prvku je vybráno. */
export function roleCounts(beams: readonly Beam[]): Map<BeamRole, number> {
  const n = (r: BeamRole) => beams.filter((b) => b.role === r).length;
  return new Map(BEAM_ROLES.map((r): [BeamRole, number] => [r, n(r)]).filter(([, c]) => c > 0));
}

const beamsText = (n: number) => `${n} ${n < 5 ? 'trámy' : 'trámů'}`;

export function BeamsHead({ s, beams }: { s: Session; beams: readonly Beam[] }) {
  const [b] = beams;
  if (!b) return null;
  if (beams.length > 1) {
    const parts = [...roleCounts(beams)].sort((x, y) => y[1] - x[1]);
    return (
      <Head role={null} title={beamsText(beams.length)}>
        {parts.map(([r, n]) => `${n}× ${BEAM_ROLE_NAMES[r].toLowerCase()}`).join(' · ')}
      </Head>
    );
  }
  const t = s.model.beamTypes[b.typeId];
  const pos = beamPosition(s.model, b.id);
  return (
    <Head role={b.role} title={BEAM_ROLE_NAMES[b.role]}>
      {[t && `${t.mark} · ${t.name}`, pos > 0 && `poz. ${pos}`].filter(Boolean).join(' · ')}
    </Head>
  );
}

/** Vazba na generátor krovu (základ 16). */
function GeneratorStrip({ s, b }: { s: Session; b: Beam }) {
  if (!b.generator) return null;
  const roofId = s.model.roofFrames[b.generator.generatorId]?.roofId;
  const open = () => roofId && openFrameDialog(s, roofId);
  if (!b.generator.locked)
    return (
      <Strip
        icon="tpl-link"
        testid="beam-generator"
        action={
          roofId && (
            <LinkBtn testid="beam-frame-settings" onClick={open}>
              Nastavení krovu…
            </LinkBtn>
          )
        }
      >
        Z generátoru krovu
      </Strip>
    );
  return (
    <Strip
      icon="lock"
      kind="lock"
      testid="beam-generator"
      actions={
        <>
          <Btn testid="beam-restore" onClick={() => s.run('beam.restoreGenerator', { beamIds: [b.id] })}>
            Vrátit generátoru
          </Btn>
          {roofId && (
            <Btn testid="beam-frame-settings" onClick={open}>
              Nastavení krovu…
            </Btn>
          )}
        </>
      }
    >
      <b>Upraveno ručně</b> (zamčeno)
    </Strip>
  );
}

/** Trám leží daleko mimo své podlaží: nabídne nastavit podlaží na strop pod ním (storey.update). */
function StoreyStrip({ s, beams }: { s: Session; beams: readonly Beam[] }) {
  const b = beams.find((x) => beamOffStorey(s.model, x));
  if (!b) return null;
  const st = s.model.storeys[b.storeyId];
  const z = storeyElevationFromSlabBelow(s.model, b);
  const low = Math.min(b.start.z, b.end.z);
  const level = z === null ? '' : (z / 1000).toFixed(3).replace('.', ',');
  return (
    <Strip
      icon="tpl-warn"
      kind="warn"
      testid="beam-storey-warn"
      actions={
        z !== null && (
          <Btn
            testid="beam-storey-fix"
            title={`Nastaví výšku podlaží na ${level} (strop pod ním); konstrukce zůstanou na místě`}
            onClick={() => s.run('storey.update', { storeyId: b.storeyId, elevation: z, keepElements: true })}
          >
            Nastavit výšku podlaží {st?.name} na {level}
          </Btn>
        )
      }
    >
      <span title="Krov patří do podlaží podkroví, které začíná na stropě pod ním.">
        Leží {dec1(Math.abs(low) / 1000)} m {low < 0 ? 'pod podlažím' : 'nad podlažím'} {st?.name}
      </span>
    </Strip>
  );
}

export function Strips({ s, beams }: { s: Session; beams: readonly Beam[] }) {
  const [b] = beams;
  const generated = beams.filter((x) => x.generator).length;
  return (
    <>
      {beams.length === 1 && b && <GeneratorStrip s={s} b={b} />}
      {beams.length > 1 && (
        <Strip icon="tpl-link" testid="beam-generator" action={<GroupBtn s={s} />}>
          {generated ? `${generated} z generátoru krovu` : 'Mimo generátor krovu'}
        </Strip>
      )}
      <StoreyStrip s={s} beams={beams} />
    </>
  );
}
