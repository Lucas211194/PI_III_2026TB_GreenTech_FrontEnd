import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

// Lotes de produção, prévia do plantio, resumo e capacidade (backend: lotePlantio)
export const loteService = {
  /** params: { status: 'AT,PR', cultura, mesa, estufa, busca, plantio_de, plantio_ate, colheita_de, colheita_ate, ordering } */
  async listar(params) {
    const res = await apiClient.get('/lotes/', { params })
    return extrairLista(res.data)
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

  /** Perda total do lote */
  async registrarPerda(id, motivo) {
    const res = await apiClient.post(`/lotes/${id}/registrar_perda/`, { motivo })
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

  async capacidade() {
    const res = await apiClient.get('/estrutura/capacidade/')
    return res.data
  },
}

export default loteService
