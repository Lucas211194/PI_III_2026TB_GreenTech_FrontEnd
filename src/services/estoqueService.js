import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

export const estoqueService = {
  async listarInsumos() {
    const res = await apiClient.get('/insumos/')
    return extrairLista(res.data)
  },

  async criarInsumo(dadosInsumo, saldoInicial = 0) {
    const res = await apiClient.post('/insumos/', {
      nome: dadosInsumo.nome,
      tipo: dadosInsumo.tipo,
      unidade: dadosInsumo.unidade,
      estoque_minimo: dadosInsumo.tipo === 'MI' ? 0 : dadosInsumo.estoque_minimo,
      validade: dadosInsumo.validade || null,
      fornecedor: dadosInsumo.fornecedor || null,
      saldo_inicial: saldoInicial || undefined,
      componentes: dadosInsumo.tipo === 'MI' ? dadosInsumo.componentes : undefined,
    })
    return res.data
  },

  async atualizarInsumo(id, dados) {
    const res = await apiClient.put(`/insumos/${id}/`, dados)
    return res.data
  },

  async excluirInsumo(id) {
    const res = await apiClient.delete(`/insumos/${id}/`)
    return res.data
  },

  async listarMovimentacoesInsumo() {
    const res = await apiClient.get('/movimentacoes-insumo/')
    return extrairLista(res.data)
  },

  async registrarMovimentacaoInsumo(dados) {
    const res = await apiClient.post('/movimentacoes-insumo/', dados)
    return res.data
  },

  async estornarMovimentacaoInsumo(id, motivo) {
    const res = await apiClient.post(`/movimentacoes-insumo/${id}/estornar/`, { motivo })
    return res.data
  },

  async listarPrevisoes(params) {
    const res = await apiClient.get('/estoque/previsao-prophet/', { params })
    return extrairLista(res.data)
  },

  async enviarOcrNota(formData) {
    const res = await apiClient.post('/estoque/ocr-nota-fiscal/', formData)
    return res.data
  },

  async confirmarLoteNota(payload) {
    const res = await apiClient.post('/estoque/confirmar-lote-nf/', payload)
    return res.data
  },
}

export default estoqueService