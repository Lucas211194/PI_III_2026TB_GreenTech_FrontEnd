import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

export const produtoService = {
  async listarSaldos(params) {
    const res = await apiClient.get('/produtos-estoque/', { params })
    return extrairLista(res.data)
  },

  async listarMovimentos(params) {
    const res = await apiClient.get('/movimentos-produto/', { params })
    return extrairLista(res.data)
  },

  async registrarSaida(dados) {
    const res = await apiClient.post('/movimentos-produto/', dados)
    return res.data
  },

  async estornar(id, motivo) {
    const res = await apiClient.post(`/movimentos-produto/${id}/estornar/`, { motivo })
    return res.data
  },
}

export default produtoService
