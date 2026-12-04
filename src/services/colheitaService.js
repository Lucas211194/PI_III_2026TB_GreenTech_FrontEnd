import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

export const colheitaService = {
  async listarOrdens(params) {
    const res = await apiClient.get('/ordens-colheita/', { params })
    return extrairLista(res.data)
  },

  async abrirOrdem(loteId, dataPrevista) {
    const res = await apiClient.post('/ordens-colheita/', { lote: loteId, data_prevista: dataPrevista })
    return res.data
  },

  async encerrarOrdem(id, observacao = '') {
    const res = await apiClient.post(`/ordens-colheita/${id}/encerrar/`, { observacao })
    return res.data
  },

  async cancelarOrdem(id, motivo = '') {
    const res = await apiClient.post(`/ordens-colheita/${id}/cancelar/`, { motivo })
    return res.data
  },

  async registrar(dados) {
    const res = await apiClient.post('/colheita/', dados)
    return res.data
  },
}

export default colheitaService
