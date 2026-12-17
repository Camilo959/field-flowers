/**
 * Viñeta suave (ART_DIRECTION §2, ART_PROPOSAL §4.7): `Shade` a ≤ 15 % en las
 * esquinas y transparente en el centro. Es CSS sobre el canvas, no un pase de
 * post-proceso: no cuesta nada en móvil. Va debajo de todo el texto.
 */
export function Vignette() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 [background:radial-gradient(ellipse_at_50%_46%,transparent_52%,color-mix(in_srgb,var(--c-shade)_15%,transparent)_100%)]"
    />
  );
}
