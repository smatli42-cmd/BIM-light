// Zaměření v info boxu terénu (navrh-teren T1c): body, které čekají, a napojení na okolí. Každá změna je příkaz
// registru; kresba souboru v projektu není, proto se tu body řeší ze seznamu.
import { useState } from 'preact/hooks';
import { BLEND, isUsed, MAX_EDGE, waiting, type PointSource } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Group, Row } from '../infopanel/parts.tsx';
import { MenuItem } from '../kit/Menu.tsx';
import { Popover } from '../kit/Popover.tsx';
import { openAround, openSurveyWizard } from './open.ts';
import { cz, Meters } from './parts.tsx';
import { bodu } from './survey-answers.ts';
import { EdgesGroup } from './EdgesInfo.tsx';
import { chooseFile } from './SurveySource.tsx';
import { IssueList } from './SurveyIssues.tsx';
import '../../styles/terrain-survey.css';

export function SurveySource({ s, src, remove }: { s: Session; src: PointSource; remove: () => void }) {
  const reload = () => void chooseFile(s, openSurveyWizard(s, src));
  return (
    <div class="tw-source" data-testid="terrain-source">
      <Icon name="terrain" size={18} />
      <span>
        <b title={src.file}>Zaměření geodeta</b>
        <small>
          {bodu(src.points.filter(isUsed).length)} · {src.file} · {src.fetched.slice(0, 4)}
        </small>
      </span>
      <Popover button="⋯" class="icon-btn" title="Další" testid="terrain-source-more" right>
        {(close) => (
          <>
            <MenuItem icon="import" label="Načíst znovu ze souboru…" testid="survey-reload" onClick={() => (close(), reload())} />
            <MenuItem icon="trash" label="Odebrat zaměření" testid="terrain-remove" onClick={() => (close(), remove())} />
          </>
        )}
      </Popover>
    </div>
  );
} // prettier-ignore

/** Přidat podklad: zaměření vždy, okolí jen když ho terén nemá. */
export function AddSource({ s, around }: { s: Session; around: boolean }) {
  return (
    <Popover button="Přidat…" class="btn" testid="terrain-add">
      {(close) => (
        <>
          <MenuItem icon="terrain" label="Zaměření ze souboru…" testid="terrain-add-survey" onClick={() => (close(), openSurveyWizard(s))} />
          {!around && (
            <MenuItem icon="import" label="Okolí z ČÚZK…" testid="terrain-add-cuzk" onClick={() => (close(), openAround(s))} />
          )}
        </>
      )}
    </Popover>
  );
} // prettier-ignore

function Issues({ s, src }: { s: Session; src: PointSource }) {
  const list = waiting(src.points);
  const [picked, pick] = useState<number | null>(null);
  if (!list.length) return null;
  const at = (point: number) => ({ sourceId: src.id, point });
  const several = (point: number) => ({ sourceId: src.id, points: [point] });
  return (
    <Group s={s} k="ter-vyresit" icon="tpl-warn" title="K vyřešení" sum={bodu(list.length)}>
      <p class="tw-hint">Tyhle body v terénu nejsou, dokud o nich nerozhodneš.</p>
      <IssueList
        issues={list.map((p) => ({ index: p.index, was: p, now: p }))}
        picked={picked}
        pick={(i) => pick(i === picked ? null : i)}
        decide={{
          height: (i, z) => s.run('terrain.setPointHeight', { ...at(i), z }),
          accept: (i) => s.run('terrain.acceptPoints', several(i)),
          exclude: (i) => s.run('terrain.excludePoints', several(i)),
        }}
      />
    </Group>
  );
}

/** Napojení a posun: společné pro všechna zaměření, posun pro každé zvlášť. */
export function SurveyGroups({ s, list }: { s: Session; list: readonly PointSource[] }) {
  const t = s.model.site?.terrain;
  if (!t || !list.length) return null;
  const [blend, edge] = [t.blend ?? BLEND, t.maxEdge ?? MAX_EDGE];
  return (
    <>
      {list.map((src) => (
        <Issues key={src.id} s={s} src={src} />
      ))}
      <EdgesGroup s={s} />
      <Group s={s} k="ter-napojeni" icon="join" title="Napojení na okolí" sum={blend ? `přechod ${cz(blend, 0)} m` : 'schod'}>
        <Row label="Přechod na">
          <Meters value={blend} digits={0} testid="terrain-blend" label="Šířka přechodu na okolí" set={(m) => s.run('terrain.setSurveyBoundary', { blend: m })} />
        </Row>
        {!t.surveyBoundary && (
          <Row label="Nejdelší hrana">
            <Meters value={edge} digits={0} testid="terrain-max-edge" label="Nejdelší hrana na okraji zaměření" set={(m) => s.run('terrain.setSurveyBoundary', { maxEdge: m })} />
          </Row>
        )}
        {list.map((src) => (
          <Row key={src.id} label="Posun výšek">
            <Meters value={src.shiftZ ?? 0} digits={2} testid="terrain-shift" label={`Posun výšek zaměření ${src.file}`} set={(dz) => s.run('terrain.shiftSource', { sourceId: src.id, dz })} />
          </Row>
        ))}
        <p class="tw-hint">Uvnitř zaměření platí jen body geodeta. Přechod 0 nechá na hranici schod.</p>
      </Group>
    </>
  );
} // prettier-ignore
