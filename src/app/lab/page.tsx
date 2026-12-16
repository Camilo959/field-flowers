import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LabLoader } from "./LabLoader";

export const metadata: Metadata = {
  title: "Laboratorio de flores",
  robots: { index: false, follow: false },
};

/** `/lab`: recetas de flores con Leva. Solo en desarrollo (regla 15). */
export default function LabPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <LabLoader />;
}
