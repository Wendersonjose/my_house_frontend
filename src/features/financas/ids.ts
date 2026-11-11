const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** IDs de lançamento, conta e categoria são UUID; rotas com outro formato viram 404 sem chamar a API. */
export function isUuidLike(value: string): boolean {
  return UUID_RE.test(value);
}
