import { redirect } from "next/navigation";

import { resolveFamilyAccess } from "@/features/familia/access";
import { isUuidLike } from "@/features/financas/ids";
import { baixarDocumento } from "@/features/documentos/api";
import { codigoFalha, disposicaoSegura, tipoPermitido } from "@/features/documentos/download";

/**
 * Download autenticado: o navegador nunca recebe o token nem o caminho do
 * Storage. O servidor busca o arquivo no Spring (que valida família e
 * vínculo) e repassa os bytes em streaming, sem cache.
 */
export async function GET(_request: Request, ctx: RouteContext<"/documentos/[id]/arquivo">) {
  const { id } = await ctx.params;
  if (!isUuidLike(id)) return new Response(null, { status: 404 });
  const detalhe = `/documentos/${id}`;

  const access = await resolveFamilyAccess(detalhe);
  if (!access.ok) {
    const c = access.failure.reason === "familia" ? access.failure.contexto : null;
    if (c?.status === "erro" && c.error.kind === "unauthorized") redirect(`/login?next=${encodeURIComponent(detalhe)}&motivo=sessao-expirada`);
    redirect(`${detalhe}?falha=indisponivel`);
  }

  const result = await baixarDocumento(access, id);
  if (!result.ok) {
    if (result.error.kind === "unauthorized") redirect(`/login?next=${encodeURIComponent(detalhe)}&motivo=sessao-expirada`);
    redirect(`${detalhe}?falha=${codigoFalha(result.error.kind)}`);
  }

  const { response } = result;
  const tipo = tipoPermitido(response.headers.get("Content-Type"));
  if (!tipo) {
    await response.body?.cancel();
    redirect(`${detalhe}?falha=formato`);
  }

  const headers = new Headers({
    "Content-Type": tipo,
    "Content-Disposition": disposicaoSegura(response.headers.get("Content-Disposition"), id),
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  const tamanho = response.headers.get("Content-Length");
  if (tamanho && /^\d+$/.test(tamanho)) headers.set("Content-Length", tamanho);
  return new Response(response.body, { status: 200, headers });
}
