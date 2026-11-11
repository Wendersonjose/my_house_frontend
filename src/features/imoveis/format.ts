import type { Imovel } from "./types";

/** "Rua X, 120 · Cidade/UF" com o que estiver disponível; null se nada foi informado. */
export function enderecoResumido(i: Pick<Imovel, "logradouro" | "numero" | "cidade" | "uf">): string | null {
  const rua = [i.logradouro, i.numero].filter(Boolean).join(", ");
  const local = [i.cidade, i.uf].filter(Boolean).join("/");
  const partes = [rua, local].filter(Boolean);
  return partes.length > 0 ? partes.join(" · ") : null;
}

/** Busca local (nome, tipo, cidade, UF, endereço, matrícula), sem acento e sem caixa. */
export function filtrarImoveis(lista: Imovel[], termo: string, uf: string | null): Imovel[] {
  const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const q = norm(termo.trim());
  return lista.filter((i) => {
    if (uf && i.uf !== uf) return false;
    if (!q) return true;
    const alvo = [i.descricao, i.tipoImovel, i.cidade, i.uf, i.logradouro, i.loteamento, i.matricula]
      .filter(Boolean)
      .join(" ");
    return norm(alvo).includes(q);
  });
}
