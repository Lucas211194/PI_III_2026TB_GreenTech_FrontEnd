import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

export const estoqueService = {
  // --- MOVIMENTAÇÕES DE LOTE (/estoque/) ---
  async listarMovimentacoesLote() {
    const res = await apiClient.get('/estoque/')
    return extrairLista(res.data)
  },

  async registrarMovimentacaoLote(dados) {
    const res = await apiClient.post('/estoque/', dados)
    return res.data
  },

  // --- INSUMOS (/insumos/) ---
  async listarInsumos() {
    const res = await apiClient.get('/insumos/')
    return extrairLista(res.data)
  },

  /** Cadastra o insumo; o saldo inicial vira a primeira entrada do histórico no próprio backend. */
  async criarInsumo(dadosInsumo, saldoInicial = 0) {
    const res = await apiClient.post('/insumos/', {
      nome: dadosInsumo.nome,
      tipo: dadosInsumo.tipo,
      unidade: dadosInsumo.unidade,
      // Mistura não tem saldo, então também não tem mínimo
      estoque_minimo: dadosInsumo.tipo === 'MI' ? 0 : dadosInsumo.estoque_minimo,
      validade: dadosInsumo.validade || null,
      fornecedor: dadosInsumo.fornecedor || null,
      saldo_inicial: saldoInicial || undefined,
      // Mistura: receita gravada junto com o insumo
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

  // --- MOVIMENTAÇÕES DE INSUMO (/movimentacoes-insumo/) ---
  async listarMovimentacoesInsumo() {
    const res = await apiClient.get('/movimentacoes-insumo/')
    return extrairLista(res.data)
  },

  async registrarMovimentacaoInsumo(dados) {
    const res = await apiClient.post('/movimentacoes-insumo/', dados)
    return res.data
  },

  /** Desfaz com o movimento contrário; o original continua no histórico. */
  async estornarMovimentacaoInsumo(id, motivo) {
    const res = await apiClient.post(`/movimentacoes-insumo/${id}/estornar/`, { motivo })
    return res.data
  },

  // --- PREVISÃO DE ESGOTAMENTO (RF09) --- params: { limite, recalcular }
  async listarPrevisoes(params) {
    const res = await apiClient.get('/estoque/previsao-prophet/', { params })
    return extrairLista(res.data)
  },

  // --- NOTA FISCAL OCR ---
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