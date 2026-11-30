import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

// Estoque do produto colhido: entra pela colheita, sai pela venda ou perda pós-colheita
export const produtoService = {
  /** params: { cultura, com_saldo } */
  async listarSaldos(params) {
    const res = await apiClient.get('/produtos-estoque/', { params })
    return extrairLista(res.data)
  },

  /** params: { produto, cultura, tipo, inicio, fim } */
  async listarMovimentos(params) {
    const res = await apiClient.get('/movimentos-produto/', { params })
    return extrairLista(res.data)
  },

  /** dados: { produto, tipo: 'SAIDA_VENDA' | 'SAIDA_PERDA', quantidade, justificativa } */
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
