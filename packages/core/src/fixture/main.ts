// Co ve stavbě zůstává: prvek hlavní varianty, který se nebourá. K ostatním se neměří ani neuchytává.
export interface Phased {
  readonly status: string;
  readonly variant: { readonly kind: string };
}

export const isMain = (x: Phased): boolean => x.status !== 'demolished' && x.variant.kind === 'main';
