// Drobná pole info boxu skříně: text potvrzený Enterem (jako číselná pole – jedna úprava = jeden krok Zpět).
export function Txt(props: { label: string; testid: string; value: string; on: (v: string) => void }) {
  return (
    <label>
      {props.label}
      <input
        data-testid={props.testid}
        key={props.value}
        defaultValue={props.value}
        onKeyDown={(e) => {
          const v = e.currentTarget.value.trim();
          if (e.key === 'Enter' && v !== props.value) props.on(v);
        }}
      />
    </label>
  );
}
