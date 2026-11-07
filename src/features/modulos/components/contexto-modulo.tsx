import { ConfigState } from "@/components/feedback/config-state";
import { Notice } from "@/components/feedback/notice";
import { requireFamilyScope } from "@/features/familia/scope";
import { requireAccessToken } from "@/lib/auth/session";

import type { Modulo } from "../catalogo";

/**
 * Valida a sessão no servidor (além do proxy) e mostra o contexto de acesso
 * do módulo. Para módulos com escopo de família, o contexto vem de
 * `requireFamilyScope`; nunca de um UUID fixo em produção.
 */
export async function ContextoModulo({ modulo }: { modulo: Modulo }) {
  if (!modulo.escopoFamilia) {
    const auth = await requireAccessToken(modulo.href);
    if (auth.status === "not-configured") return <ConfigState problem="auth-not-configured" />;
    if (modulo.id === "imoveis") {
      return (
        <Notice tone="info">
          Os imóveis cadastrados na API ainda não são separados por família. Para proteger os dados, a listagem e o
          detalhamento não são consultados nesta aplicação até a autorização por família ser publicada no backend.
        </Notice>
      );
    }
    return null;
  }

  const scope = await requireFamilyScope(modulo.href);
  if (!scope.ok) return scope.view;

  return (
    <Notice tone="info">
      Família definida pela configuração de homologação deste ambiente. A API confirma o vínculo da sua conta em
      cada requisição.
    </Notice>
  );
}
