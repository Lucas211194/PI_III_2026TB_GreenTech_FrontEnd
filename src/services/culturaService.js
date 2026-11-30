import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

export const culturaService = {
  /** params: { busca, categoria, tolera_temp_acima_de, tolera_umidade_acima_de, ordering } */
  async listar(params) {
    const res = await apiClient.get('/cultura/', { params })
    return extrairLista(res.data)
  },

  /** Quanto cada cultura entrega do esperado pela ficha nas últimas colheitas encerradas */
  async aproveitamento() {
    const res = await apiClient.get('/cultura/aproveitamento/')
    return res.data
  },

  async criar(dados) {
    const res = await apiClient.post('/cultura/', dados)
    return res.data
  },

  async atualizar(id, dados) {
    const res = await apiClient.put(`/cultura/${id}/`, dados)
    return res.data
  },

  async excluir(id) {
    const res = await apiClient.delete(`/cultura/${id}/`)
    return res.data
  },
}

export default culturaService