import apiClient from '@/services/api'

const TEMPO_MAXIMO_DO_ASSISTENTE_MS = 90000

export const assistenteService = {
  async perguntar(mensagem, historico = []) {
    const res = await apiClient.post(
      '/ia/chat-assistant/',
      { mensagem, historico },
      { timeout: TEMPO_MAXIMO_DO_ASSISTENTE_MS },
    )
    return res.data
  },
}

export default assistenteService
