import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

// Válvulas, registros de fluxo e decisões da IA de irrigação (RF10)
export const irrigacaoService = {
  async obterStatus() {
    const res = await apiClient.get('/irrigacao/status/')
    return res.data
  },

  // params: { limite, so_mudancas }
  async listarDecisoes(params) {
    const res = await apiClient.get('/irrigacao/decisoes-ia/', { params })
    return extrairLista(res.data)
  },

  async alterarModo(modo) {
    const res = await apiClient.post('/irrigacao/modo/', { modo })
    return res.data
  },

  /** Abre ou fecha a válvula pelo site (só no modo manual): { mesa, abrir, motivo } */
  async acionar(dados) {
    const res = await apiClient.post('/irrigacao/acionar/', dados)
    return res.data
  },

  /** Histórico de comandos das válvulas. params: { mesa, origem: 'IA' | 'MANUAL' | 'DISPOSITIVO', limite } */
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
