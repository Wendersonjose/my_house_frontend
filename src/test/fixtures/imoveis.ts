/**
 * Fixtures FICTÍCIAS de DadosDetalhamentoImovel, como o Jackson serializa
 * (BigDecimal como número, LocalDate "AAAA-MM-DD", Instant ISO 8601).
 * Nenhum dado corresponde a imóvel real.
 */
export const IMOVEL_CASA = 7;
export const IMOVEL_TERRENO = 9;

export const IMOVEL_CASA_JSON = `{"id":7,"descricao":"Casa fictícia do Vale","tipoImovel":"Casa","matricula":"00000-FIC","cnm":null,"cartorio":"Cartório Fictício de Registro","cadastroMunicipal":"CM-0001","logradouro":"Rua das Acácias Fictícias","numero":"100","cidade":"São Exemplo","uf":"SP","lote":"12","quadra":"B","loteamento":"Jardim Modelo","areaTerreno":250.00,"areaConstruida":120.50,"numeroHabiteSe":null,"dataHabiteSe":null,"valorImovel":350000.00,"valorFinanciado":280000.00,"valorEntrada":70000.00,"dataCompra":"2026-03-10","observacao":"Dados de teste","createdAt":"2026-03-10T12:00:00Z","updatedAt":"2026-03-11T09:30:00.123456Z"}`;

export const IMOVEL_TERRENO_JSON = `{"id":9,"descricao":"Terreno fictício","tipoImovel":"Terreno","matricula":null,"cnm":null,"cartorio":null,"cadastroMunicipal":null,"logradouro":null,"numero":null,"cidade":"Ribeirão Ilustrativo","uf":"MG","lote":null,"quadra":null,"loteamento":null,"areaTerreno":null,"areaConstruida":null,"numeroHabiteSe":null,"dataHabiteSe":null,"valorImovel":90000.00,"valorFinanciado":null,"valorEntrada":null,"dataCompra":null,"observacao":null,"createdAt":null,"updatedAt":null}`;

export const IMOVEIS_LISTA_JSON = `[${IMOVEL_CASA_JSON},${IMOVEL_TERRENO_JSON}]`;
