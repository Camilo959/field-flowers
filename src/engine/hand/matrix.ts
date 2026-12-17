import { Matrix4, Quaternion, Vector3 } from "three";

const pa = new Vector3();
const pb = new Vector3();
const sa = new Vector3();
const sb = new Vector3();
const qa = new Quaternion();
const qb = new Quaternion();

/**
 * `out = a → b` en `t`: posición y escala lineales, rotación esférica. `arc`
 * suma una curva hacia arriba (m, en el mundo) que vale 0 en los extremos: la
 * flor vuela en arco, no en línea recta.
 */
export function blendMatrices(a: Matrix4, b: Matrix4, t: number, out: Matrix4, arc = 0): Matrix4 {
  a.decompose(pa, qa, sa);
  b.decompose(pb, qb, sb);
  pa.lerp(pb, t);
  pa.y += arc * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
  sa.lerp(sb, t);
  qa.slerp(qb, t);
  return out.compose(pa, qa, sa);
}
