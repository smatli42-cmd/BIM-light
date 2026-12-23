// Drobná pole info boxu skříně: text potvrzený Enterem nebo odchodem z pole (jako číselná pole).
import { TextInput } from '../kit/TextInput.tsx';

export function Txt(props: { label: string; testid: string; value: string; on: (v: string) => void }) {
  return (
    <label>
      {props.label}
      <TextInput testid={props.testid} value={props.value} on={props.on} />
    </label>
  );
}
