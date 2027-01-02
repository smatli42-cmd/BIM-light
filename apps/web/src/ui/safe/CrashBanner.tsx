// „Program minule skončil nečekaně“ (docs/STAV-odolnost.md): nenápadná lišta s posledním krokem a uložením záznamu.
// Nic neodesílá, soubor si uživatel předá sám.
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { stepText } from '../../session/step-log/crash.ts';
import { crashSeen, saveCrash, stepLog } from '../../session/step-log/state.ts';
import type { Session } from '../../session/session.ts';
import { useSession } from '../use-session.ts';

const time = (ms: number) =>
  new Date(ms).toLocaleString('cs-CZ', {
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export function CrashBanner({ s }: { s: Session }) {
  useSession(s);
  const [saved, setSaved] = useState('');
  const { crash } = stepLog;
  if (!crash || crash.seen || !flag('zaznam-padu')) return null;
  const last = crash.steps.at(-1);
  const save = () =>
    saveCrash(crash)
      .then(setSaved)
      .catch((e: unknown) => s.toast(`Záznam se nepodařilo uložit: ${String(e)}`, 'bad'));
  const close = () => {
    crashSeen();
    s.changed();
  };
  return (
    <div class="safe-banner" role="status" data-testid="crash-banner">
      <span>
        <strong>Program minule skončil nečekaně</strong> ({time(crash.beat)}).{' '}
        {last && (
          <span data-testid="crash-step">
            Poslední krok – {stepText(last, s.registry.get(last.name)?.label)}.
          </span>
        )}{' '}
        {saved
          ? `Uloženo: ${saved}`
          : 'Záznam kroků pomůže najít příčinu, názvy ani rozměry z projektu v něm nejsou.'}
      </span>
      <button data-testid="crash-save" onClick={() => void save()}>
        Uložit záznam
      </button>
      <button data-testid="crash-close" onClick={close}>
        Zavřít
      </button>
    </div>
  );
}
