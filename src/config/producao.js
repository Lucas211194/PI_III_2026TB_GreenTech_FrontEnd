// Monta o "alvo" do ColheitaModal a partir do lote (tela de Produção) ou da ordem (tela de Colheitas)

const embalagensDa = (cultura) => (cultura?.unidades_venda || [])

export function alvoDeOrdem(ordem, cultura) {
  return {
    lote_id: ordem.lote,
    ordem_id: ordem.id,
    codigo: ordem.lote_codigo,
    cultura_nome: ordem.cultura_nome,
    mesa: ordem.mesa,
    unidade: ordem.unidade,
    esperado: ordem.esperado_lote,
    colhido_ate_agora: ordem.colhido_ate_agora,
    perda_no_cultivo: ordem.perda_no_cultivo,
    fator_perda_padrao_pct: ordem.fator_perda_padrao_pct,
    embalagens: embalagensDa(cultura),
  }
}

/** ordem: a ordem pendente do lote, se houver (para trazer o que já foi colhido) */
export function alvoDeLote(lote, cultura, ordem = null) {
  if (ordem) return alvoDeOrdem(ordem, cultura)
  return {
    lote_id: lote.id,
    ordem_id: null,
    codigo: lote.codigo,
    cultura_nome: lote.cultura_nome,
    mesa: lote.mesa,
    unidade: lote.unidade_producao,
    esperado: lote.expectativa_producao,
    colhido_ate_agora: 0,
    perda_no_cultivo: lote.perda_acumulada,
    fator_perda_padrao_pct: cultura?.fator_perda_padrao_pct,
    embalagens: embalagensDa(cultura),
  }
}
