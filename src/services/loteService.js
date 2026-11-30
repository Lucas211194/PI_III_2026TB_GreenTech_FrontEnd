import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

// Lotes de produção, prévia do plantio, resumo e capacidade (backend: lotePlantio)
export const loteService = {
  /** params: { status: 'AT,PR', cultura, mesa, estufa, busca, plantio_de, plantio_ate, colheita_de, colheita_ate, ordering } */
  async listar(params) {
    const res = await apiClient.get('/lotes/', { params })
    return extrairLista(res.data)
  },

  async obter(id) {
    const res = await apiClient.get(`/lotes/${id}/`)
    return res.data
  },

  /** dados: { cultura_id, mesa_id, area_m2, data_plantio, observacoes }; baixa os insumos do plantio */
  async criar(dados) {
    const res = await apiClient.post('/lotes/', dados)
    return res.data
  },

  /** Mesmo corpo do criar; não grava nada */
  async previa(dados) {
    const res = await apiClient.post('/producao/preview/', dados)
    return res.data
  },

  async atualizarObservacoes(id, observacoes) {
    const res = await apiClient.patch(`/lotes/${id}/`, { observacoes })
    return res.data
  },

  /**
   * Perda no cultivo. Parcial: { motivo, quantidade, unidade: 'KG' | 'UN' (plantas), descricao, data }.
   * Total: { motivo, total: true, descricao }.
   */
  async registrarPerda(id, dados) {
    const res = await apiClient.post(`/lotes/${id}/registrar_perda/`, dados)
    return res.data
  },

  /** params: { lote, cultura, motivo, inicio, fim } */
  async listarPerdas(params) {
    const res = await apiClient.get('/perdas/', { params })
    return extrairLista(res.data)
  },

  /** Totais por motivo e por cultura, com os mesmos filtros */
  async resumoPerdas(params) {
    const res = await apiClient.get('/perdas/resumo/', { params })
    return res.data
  },

  /** Manejo do lote: { pendentes (sugeridos pela ficha), proximos (14 dias), historico } */
  async manejos(id) {
    const res = await apiClient.get(`/lotes/${id}/manejos/`)
    return res.data
  },

  /**
   * O operador registra o que aplicou: { insumo, quantidade, aplicado_em, observacao }.
   * Confirmando um sugerido, mande também { item_padrao, data_prevista }.
   */
  async aplicar(id, dados) {
    const res = await apiClient.post(`/lotes/${id}/aplicar/`, dados)
    return res.data
  },

  /** Manejo sugerido que não foi feito: { item_padrao, data_prevista, motivo } */
  async pularManejo(id, dados) {
    const res = await apiClient.post(`/lotes/${id}/pular-manejo/`, dados)
    return res.data
  },

  /** Quanto sai de cada produto (mistura aberta nos componentes), sem gravar: { insumo, quantidade } */
  async previaAplicacao(dados) {
    const res = await apiClient.post('/producao/previa-aplicacao/', dados)
    return res.data
  },

  async historico(id) {
    const res = await apiClient.get(`/lotes/${id}/historico/`)
    return res.data
  },

  /** Cancela um plantio lançado por engano (estorna as baixas de insumo) */
  async cancelar(id) {
    await apiClient.delete(`/lotes/${id}/`)
  },

  async resumo() {
    const res = await apiClient.get('/producao/resumo/')
    return res.data
  },

  /** Previsão de colheita por semana e cultura (com faixa provável). params: { semanas, cultura } */
  async previsaoSafra(params) {
    const res = await apiClient.get('/producao/previsao-safra/', { params })
    return res.data
  },

  /** "O cliente quer X para tal dia": params { cultura, quantidade, data, unidade_venda } */
  async disponibilidade(params) {
    const res = await apiClient.get('/producao/disponibilidade/', { params })
    return res.data
  },

  async capacidade() {
    const res = await apiClient.get('/estrutura/capacidade/')
    return res.data
  },
}

export default loteService
