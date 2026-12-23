// Jedno pole informací o projektu (návrh výkresových listů 3.2): popisek vlevo, hodnota vpravo, (i) = nápověda.
// Hodnota se zapíše příkazem project.setInfo při opuštění pole (change), takže jedno pole = jeden krok Zpět.
// Vlastní pole má popisek jako vstup (přejmenování) a tlačítka nahoru / dolů / smazat.
import { INFO_STAGES, infoValue, type InfoFieldValue } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Input } from '../kit/Input.tsx';
import { TextArea } from '../kit/TextArea.tsx';

const CUSTOM_STAGE = '__vlastni';

const setValue = (s: Session, key: string, value: string) => {
  if (value !== infoValue(s.model, key)) s.run('project.setInfo', { values: { [key]: value } });
};

function StageInput({ s, f }: { s: Session; f: InfoFieldValue }) {
  const known = !f.value || INFO_STAGES.some((x) => x.value === f.value);
  // Zvolené „vlastní…“ platí jen pro hodnotu, u které se zvolilo; po Zpět rozhoduje zase hodnota.
  const [ownAt, setOwnAt] = useState<string | null>(null);
  const own = !known || ownAt === f.value;
  return (
    <span class="pi-stage">
      <select
        data-testid={`pi-${f.key}`}
        value={own ? CUSTOM_STAGE : f.value}
        onChange={(e) => {
          const v = e.currentTarget.value;
          setOwnAt(v === CUSTOM_STAGE ? f.value : null);
          if (v !== CUSTOM_STAGE) setValue(s, f.key, v);
        }}
      >
        <option value="">—</option>
        {INFO_STAGES.map((x) => (
          <option key={x.value} value={x.value}>
            {x.label}
          </option>
        ))}
        <option value={CUSTOM_STAGE}>vlastní…</option>
      </select>
      {own && (
        <Input
          data-testid={`pi-${f.key}-own`}
          value={known ? '' : f.value}
          placeholder="vlastní stupeň"
          onChange={(e) => {
            setOwnAt(null);
            setValue(s, f.key, e.currentTarget.value);
          }}
        />
      )}
    </span>
  );
}

/** Logo kanceláře (výkresy V3): obrázek PNG / JPEG / SVG jako data URL, náhled a odebrání. */
function LogoInput({ s, f }: { s: Session; f: InfoFieldValue }) {
  const load = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' && setValue(s, f.key, reader.result);
    reader.readAsDataURL(file);
  };
  return (
    <span class="pi-logo">
      {f.value && <img src={f.value} alt="logo" style={{ maxHeight: '32px', maxWidth: '96px' }} />}
      <input
        data-testid={`pi-${f.key}`}
        type="file"
        accept="image/png,image/jpeg,image/svg+xml"
        onChange={(e) => {
          load(e.currentTarget.files?.[0]);
          // Tentýž soubor jde po Odebrat vybrat znovu.
          e.currentTarget.value = '';
        }}
      />
      {f.value && (
        <button type="button" data-testid={`pi-${f.key}-remove`} onClick={() => setValue(s, f.key, '')}>
          Odebrat
        </button>
      )}
    </span>
  );
}

function ValueInput({ s, f }: { s: Session; f: InfoFieldValue }) {
  const testid = `pi-${f.key}`;
  if (f.kind === 'image') return <LogoInput s={s} f={f} />;
  const change = (e: { currentTarget: { value: string } }) => setValue(s, f.key, e.currentTarget.value);
  if (f.kind === 'stage') return <StageInput s={s} f={f} />;
  if (f.kind === 'multiline')
    return (
      <TextArea
        testid={testid}
        rows={Math.max(2, f.value.split('\n').length)}
        value={f.value}
        onSet={(v) => setValue(s, f.key, v)}
      />
    );
  if (f.kind === 'date') return <Input data-testid={testid} type="date" value={f.value} onChange={change} />;
  return <Input data-testid={testid} value={f.value} onChange={change} />;
}

function CustomLabel({
  s,
  f,
  first,
  last,
}: {
  s: Session;
  f: InfoFieldValue;
  first: boolean;
  last: boolean;
}) {
  const move = (index: number) => s.run('project.moveInfoField', { key: f.key, index });
  return (
    <span class="pi-label pi-custom">
      <Input
        data-testid={`pi-label-${f.key}`}
        aria-label="Název pole"
        value={f.label}
        onChange={(e) => {
          const label = e.currentTarget.value;
          if (label !== f.label) s.run('project.updateInfoField', { key: f.key, label });
        }}
      />
      <span class="pi-tools">
        <button title="Nahoru" disabled={first} onClick={() => move(Math.max(0, indexOf(s, f.key) - 1))}>
          ↑
        </button>
        <button title="Dolů" disabled={last} onClick={() => move(indexOf(s, f.key) + 1)}>
          ↓
        </button>
        <button
          title="Smazat pole"
          data-testid={`pi-delete-${f.key}`}
          onClick={() => s.run('project.deleteInfoField', { key: f.key })}
        >
          ✕
        </button>
      </span>
    </span>
  );
}

/** Pořadí vlastního pole mezi vlastními poli jeho skupiny. */
function indexOf(s: Session, key: string): number {
  const custom = s.model.project.info?.custom ?? [];
  const group = custom.find((c) => c.key === key)?.group;
  return custom.filter((c) => c.group === group).findIndex((c) => c.key === key);
}

export function InfoField(props: { s: Session; f: InfoFieldValue; first?: boolean; last?: boolean }) {
  const { s, f } = props;
  return (
    <div class="pi-row" data-testid={`pi-row-${f.key}`}>
      {f.custom ? (
        <CustomLabel s={s} f={f} first={props.first === true} last={props.last === true} />
      ) : (
        <span class="pi-label">
          {f.label}
          {f.help && (
            <span class="ib-info" title={f.help} aria-label={f.help}>
              <Icon name="info" size={12} />
            </span>
          )}
        </span>
      )}
      <ValueInput s={s} f={f} />
    </div>
  );
}
