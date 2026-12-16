import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from "three";

const scratch = new Vector3();

/**
 * Acumula triángulos (posición + color por vértice) y los entrega como una
 * única `BufferGeometry` no indexada. Sin `mergeGeometries`: así el número de
 * triángulos es exacto y cada cara lleva su propio color (D-028).
 */
export class GeometryBuilder {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];

  /** Añade un triángulo. Los puntos van en espacio local y `m` los coloca. */
  triangle(m: Matrix4, a: Vector3, b: Vector3, c: Vector3, ca: Color, cb: Color, cc: Color): void {
    this.push(m, a, ca);
    this.push(m, b, cb);
    this.push(m, c, cc);
  }

  /** Cuadrilátero a-b-c-d en sentido antihorario visto desde su cara delantera. */
  quad(
    m: Matrix4,
    a: Vector3,
    b: Vector3,
    c: Vector3,
    d: Vector3,
    ca: Color,
    cb: Color,
    cc: Color,
    cd: Color,
  ): void {
    this.triangle(m, a, b, c, ca, cb, cc);
    this.triangle(m, a, c, d, ca, cc, cd);
  }

  get triangleCount(): number {
    return this.positions.length / 9;
  }

  toGeometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    // No indexada: normales de cara. `flatShading` no las usa para iluminar,
    // pero el `normalBias` de las sombras sí.
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  }

  private push(m: Matrix4, p: Vector3, color: Color): void {
    scratch.copy(p).applyMatrix4(m);
    this.positions.push(scratch.x, scratch.y, scratch.z);
    // `Color` guarda componentes lineales: es lo que espera `vertexColors`.
    this.colors.push(color.r, color.g, color.b);
  }
}

/** Triángulos de `GeometryBuilder.toGeometry()`. */
export function triangleCount(geometry: BufferGeometry): number {
  return geometry.getAttribute("position").count / 3;
}
