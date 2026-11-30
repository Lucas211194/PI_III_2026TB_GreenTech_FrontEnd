import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

export const colheitaService = {
  /** params: { lote, cultura, inicio, fim } */
  async listar(params) {
    const res = await apiClient.get('/colheita/', { params })
    return extrairLista(res.data)
  },

  /**
   * Registra a colheita e encerra o lote. Informa só o total colhido, na unidade da cultura;
   * a perda é calculada pelo backend (esperado − colhido).
   * @param {Object} dados { lote_id, quantidade_colhida, data_colheita?, observacao? }
   */
  async registrar(dados) {
    const res = await apiClient.post('/colheita/', dados)
    return res.data
  },
}

export default colheitaService
