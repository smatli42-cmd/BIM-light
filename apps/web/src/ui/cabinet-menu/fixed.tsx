// Míra jen ke čtení: vypadá jako pole, ale nejde přepsat (hloubka přihrádky, spára mezi čely).
export const Fixed = ({ label, value, testid }: { label: string; value: number; testid?: string }) => (
  <div class="cp-num">
    <span>{label}</span>
    <span class="cp-in cm-fixed" data-testid={testid}>
      {value}
      <i>mm</i>
    </span>
  </div>
);
