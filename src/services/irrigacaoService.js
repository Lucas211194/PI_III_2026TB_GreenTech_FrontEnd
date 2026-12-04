import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

export const irrigacaoService = {
  async obterStatus() {
    const res = await apiClient.get('/irrigacao/status/')
    return res.data
  },

  async listarDecisoes(params) {
    const res = await apiClient.get('/irrigacao/decisoes-ia/', { params })
    return extrairLista(res.data)
  },

  async alterarModo(modo) {
    const res = await apiClient.post('/irrigacao/modo/', { modo })
    return res.data
  },

  async acionar(dados) {
    const res = await apiClient.post('/irrigacao/acionar/', dados)
    return res.data
  },

  async listarAcionamentos(params) {
    const res = await apiClient.get('/irrigacao/acionamentos/', { params })
    return extrairLista(res.data)
  },

  async avaliar() {
    const res = await apiClient.post('/irrigacao/avaliar/')
    return extrairLista(res.data)
  },
}

export default irrigacaoService
