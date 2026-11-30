import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

// Ordens de colheita (com colheitas parciais) e os lançamentos de colheita
export const colheitaService = {
  /** params: { status: 'PENDENTE,REALIZADA', cultura, lote, inicio, fim, ordering: 'prevista'|'-prevista'|'encerrada'|'-encerrada' } */
  async listarOrdens(params) {
    const res = await apiClient.get('/ordens-colheita/', { params })
    return extrairLista(res.data)
  },

  async abrirOrdem(loteId, dataPrevista) {
    const res = await apiClient.post('/ordens-colheita/', { lote: loteId, data_prevista: dataPrevista })
    return res.data
  },

  /** Calcula a perda (esperado − colhido) e encerra o lote */
  async encerrarOrdem(id, observacao = '') {
    const res = await apiClient.post(`/ordens-colheita/${id}/encerrar/`, { observacao })
    return res.data
  },

  async cancelarOrdem(id, motivo = '') {
    const res = await apiClient.post(`/ordens-colheita/${id}/cancelar/`, { motivo })
    return res.data
  },

  /**
   * Registra uma colheita (parcial ou a última, com encerrar=true).
   * @param {Object} dados { ordem | lote_id, quantidade_colhida | (unidade_venda + quantidade_unidades),
   *                         data_colheita?, observacao?, encerrar? }
   */
  async registrar(dados) {
    const res = await apiClient.post('/colheita/', dados)
    return res.data
  },
}

export default colheitaService
