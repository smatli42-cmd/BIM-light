// Kresbičky menu skupiny přesně z makety (docs/maketa-menu-skupiny.md, varianta A): tah 1,8, barva textu.
const PATHS = {
  group: 'M4 4h9v9H4zM11 11h9v9h-9z',
  add: 'M4 4h9v9H4zM17 12v8M13 16h8',
  remove: 'M4 4h9v9H4zM13 16h8',
  done: 'M5 12.5l4.5 4.5L19 7',
  cancel: 'M6 6l12 12M18 6L6 18',
  back: 'M15 6l-6 6 6 6',
  chevron: 'M9 6l6 6-6 6',
} as const;

export type GlyphName = keyof typeof PATHS;

export function Glyph({ name, size = 18 }: { name: GlyphName; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
