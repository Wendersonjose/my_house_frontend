import type { Metadata } from "next";

import { PaginaModulo } from "@/features/modulos/components/pagina-modulo";

export const metadata: Metadata = { title: "Documentos" };

export default function Page() {
  return <PaginaModulo id="documentos" />;
}
