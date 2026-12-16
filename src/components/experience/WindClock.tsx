"use client";

import { useFrame } from "@react-three/fiber";
import { advanceWind, type WindUniforms } from "@/engine/flowers/wind";
import { MAX_DELTA_SEC } from "./frameOrder";

/** Hace correr el uniform de tiempo del viento. Sin render ni estado de React. */
export function WindClock({ wind }: { wind: WindUniforms }) {
  useFrame((_, delta) => advanceWind(wind, Math.min(delta, MAX_DELTA_SEC)));
  return null;
}
