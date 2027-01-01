// Info box pohledu (revize rozhraní R5, maketa var. A): nástroj Výběr a nic nevybráno → nastavení okna, kde
// se pracuje (půdorys, uložený pohled, řez, 3D), ve skupinách Pohled, Vrstvy a kóty, Co jde vybrat, Popsat
// najednou a Kontrola. Každá volba jen volá příkaz z registru (stejný jako v liště okna).
import { switcherStyles, viewDiff, type GraphicView, type Id } from '@bim-light/core';
import { windowSection } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { currentSet, openStorey, switchSet } from '../../session/sets.ts';
import { sadaOkna, slovo } from '../../session/sada-okna.ts';
import { windowSet } from '../../session/window-set.ts';
import { activate } from '../../session/windows.ts';
import { active3d, is3DFocused } from '../../view3d/state.ts';
import { Button } from '../kit/Button.tsx';
import { Input } from '../kit/Input.tsx';
import { phaseChoice, phaseFilters, phaseTarget } from '../bottom/phase.tsx';
import { PieceCutGroup } from '../piece-drawing/PieceCutFields.tsx';
import { TempSection } from '../infobox/TempSection.tsx';
import { ScaleSelect } from '../ScaleSelect.tsx';
import { newViewFromWindow, saveViewAsStyle } from '../../session/view-actions.ts';
import { FoundationGroup, Storeys3dRow } from '../footing/FoundationGroup.tsx';
import { FootingDetailGroup, FootingLabelGroup } from '../footing/DrawingGroups.tsx';
import { RulesGroup } from '../footing/RulesGroup.tsx';
import { TerrainDrawingGroups } from '../terrain/TerrainDrawing.tsx';
import { Group, Groups, InfoHead, Row } from './parts.tsx';
import { SavedViewGroups } from './saved-view.tsx';
import { CheckGroup } from './check-group.tsx';
import { LabelGroup, LayersGroup, PickGroup } from './view-groups.tsx';

type Kind = 'plan' | 'section' | '3d';

/** Druh okna, kde se pracuje, a jeho pohled. */
function target(s: Session): { kind: Kind; view: GraphicView & { id: Id; name: string } } {
  if (is3DFocused(s)) return { kind: '3d', view: active3d(s) };
  const sec = windowSection(s, s.active);
  if (sec) return { kind: 'section', view: sec };
  return { kind: 'plan', view: s.view };
}

/** Hlavička: půdorys podlaží (uložený pohled pod ním s návratem do pracovního okna), řez, 3D. */
function ViewHead({ s, kind }: { s: Session; kind: Kind }) {
  const v = s.view;
  const storey = s.model.storeys[v.storeyId]?.name ?? '';
  if (kind === '3d')
    return <InfoHead icon="cube" title={active3d(s).name || '3D model'} sub="nic nevybráno" />;
  if (kind === 'section') {
    const sec = windowSection(s, s.active);
    return <InfoHead icon="section" title={sec?.name ?? 'Řez'} sub="nic nevybráno" />;
  }
  if (v.kind === 'foundation')
    return <InfoHead icon="footing" title="Půdorys základů" sub={`pod ${storey}`} />;
  if (v.kind === 'ceiling') return <InfoHead icon="ceiling" title="Pohled na strop" sub={storey} />;
  if (!v.saved) return <InfoHead icon="plan" title={`Půdorys ${storey}`} sub="nic nevybráno" />;
  const back = () => (activate(s, s.active), openStorey(s, v.storeyId));
  return (
    <InfoHead icon="plan" title={`Půdorys ${storey}`} sub={`uložený pohled „${v.name}“`}>
      <Button
        testid="back-to-working"
        title="Pracovní okno podlaží se zvolenou sadou (Studie, Projekt…); uložený pohled zůstane, jak je"
        onClick={back}
      >
        ← Pracovní okno {storey}
      </Button>
    </InfoHead>
  );
}

/** Sada okna: 3D a uložený pohled mění svůj styl, pracovní okno přepne sadu (jako Sada ▾ v horní liště). */
function setOf(s: Session, kind: Kind): { id: Id; pick: (id: Id) => void } {
  const ws = sadaOkna() ? windowSet(s) : null;
  if (ws) return { id: ws.view.styleId, pick: ws.pick };
  if (kind === '3d') {
    const v = active3d(s);
    return { id: v.styleId, pick: (styleId) => s.run('view3d.setStyle', { viewId: v.id, styleId }) };
  }
  if (kind === 'plan' && s.view.saved) {
    const v = s.view;
    return { id: v.styleId, pick: (styleId) => s.run('view.setStyle', { viewId: v.id, styleId }) };
  }
  return { id: currentSet(s), pick: (id) => switchSet(s, id) };
}

function SetRow({ s, kind }: { s: Session; kind: Kind }) {
  const d = s.model.display;
  const set = setOf(s, kind);
  const list = switcherStyles(d);
  const cur = d.styles[set.id];
  if (cur && !list.includes(cur)) list.push(cur);
  return (
    <Row label="Sada">
      <select data-testid="ib-set" value={set.id} onChange={(e) => set.pick(e.currentTarget.value)}>
        {list.map((st) => (
          <option key={st.id} value={st.id}>
            {st.name}
          </option>
        ))}
      </select>
    </Row>
  );
}

/** Řez a pohled na fasádu s místními úpravami: uložit je jako nový styl (půdorys to má v Úpravách pohledu). */
function SaveStyleButton({ s }: { s: Session }) {
  const sec = windowSection(s, s.active);
  const n = sec ? viewDiff(s.model.display, sec).length : 0;
  if (!sec || !n) return null;
  return (
    <Button
      testid="ib-save-style"
      title={slovo(
        `Styl i s místními úpravami (${n}) pod novým názvem; toto okno ho začne používat`,
        `Sada i s místními úpravami (${n}) pod novým názvem; toto okno ji začne používat`,
      )}
      onClick={() => saveViewAsStyle(s, sec)}
    >
      {slovo('Uložit jako nový styl…', 'Uložit jako novou sadu…')}
    </Button>
  );
}

function ScaleRow({ s, kind }: { s: Session; kind: Kind }) {
  const sec = kind === 'section' ? windowSection(s, s.active) : null;
  if (kind === '3d') return null;
  const value = sec ? sec.scale : s.view.scale;
  const pick = (scale: number) =>
    sec
      ? s.run('section.update', { sectionId: sec.id, scale })
      : s.run('view.setScale', { viewId: s.view.id, scale });
  return (
    <Row label="Měřítko">
      <ScaleSelect value={value} onPick={pick} testid="ib-view-scale" />
    </Row>
  );
}

function CutRow({ s }: { s: Session }) {
  return (
    <Row label="Výška řezu">
      <span class="ib5-unit" data-unit="mm">
        <Input
          data-testid="ib-cut-plane"
          type="number"
          min={0}
          step={100}
          value={s.view.cutPlane}
          title="Výška roviny řezu půdorysu nad podlažím (mm)"
          onChange={(e) => {
            const v = Number(e.currentTarget.value);
            if (v >= 0) s.run('view.setCutPlane', { viewId: s.view.id, height: v });
          }}
        />
      </span>
    </Row>
  );
}

function PhaseRow({ s }: { s: Session }) {
  const t = phaseTarget(s);
  const { current, pick } = phaseChoice(s.model, t.view, t.set);
  return (
    <Row label="Fáze">
      <select
        data-testid="ib-phase"
        value={current ?? ''}
        onChange={(e) => pick((e.currentTarget.value || null) as Id | null)}
      >
        <option value="">Vše</option>
        {phaseFilters(s.model).map((f) => (
          <option key={f.id} value={f.id}>
            {f.label}
          </option>
        ))}
      </select>
    </Row>
  );
}

function ViewGroup({ s, kind }: { s: Session; kind: Kind }) {
  const set = s.model.display.styles[setOf(s, kind).id]?.name ?? '';
  const sec = kind === 'section' ? windowSection(s, s.active) : null;
  const scale = kind === '3d' ? '' : `, 1:${sec ? sec.scale : s.view.scale}`;
  const canSave = kind === 'section' || kind === '3d' || (kind === 'plan' && !s.view.saved);
  return (
    <Group s={s} k="pohled" icon="eye" title="Pohled" sum={`${set}${scale}`}>
      <SetRow s={s} kind={kind} />
      {kind === 'section' && <SaveStyleButton s={s} />}
      {kind === '3d' && <Storeys3dRow s={s} />}
      <ScaleRow s={s} kind={kind} />
      {kind === 'plan' && s.view.kind !== 'foundation' && s.view.kind !== 'ceiling' && <CutRow s={s} />}
      <PhaseRow s={s} />
      {canSave && (
        <Button
          testid="ib-save-view"
          title="Uloží okno jako pohled (kopie, Revit Duplicate View)"
          onClick={() => newViewFromWindow(s)}
        >
          Uložit jako pohled
        </Button>
      )}
    </Group>
  );
}

export function ViewInfo({ s }: { s: Session }) {
  const t = target(s);
  const sec = t.kind === 'section' ? windowSection(s, s.active) : null;
  // V půdorysu základů jiné prvky nejsou: filtr výběru a hromadné popisky stěn tam nemají co dělat.
  const foundation = t.kind === 'plan' && s.view.kind === 'foundation';
  const ceiling = t.kind === 'plan' && s.view.kind === 'ceiling';
  return (
    <>
      <ViewHead s={s} kind={t.kind} />
      <Groups>
        {sec?.piece && <PieceCutGroup s={s} sec={sec} />}
        <ViewGroup s={s} kind={t.kind} />
        {t.kind === 'plan' && <SavedViewGroups s={s} v={s.view} />}
        {t.kind === '3d' && <FoundationGroup s={s} />}
        {sec && <FootingDetailGroup s={s} sectionId={sec.id} />}
        {sec && <TerrainDrawingGroups s={s} sec={sec} />}
        {foundation && <FootingLabelGroup s={s} />}
        <LayersGroup s={s} kind={t.kind} />
        {!foundation && <PickGroup s={s} />}
        {t.kind !== '3d' && !foundation && !ceiling && <LabelGroup s={s} />}
        <CheckGroup s={s} />
        {foundation && <RulesGroup s={s} />}
      </Groups>
      <TempSection s={s} />
    </>
  );
}
