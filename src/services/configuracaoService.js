import apiClient from '@/services/api'

export const configuracaoService = {
  async obterLocalizacao() {
    const res = await apiClient.get('/configuracao/localizacao/')
    return res.data
  },

  async salvarLocalizacao(dados) {
    const res = await apiClient.put('/configuracao/localizacao/', dados)
    return res.data
  },

  async buscarCidades(termo) {
    const res = await apiClient.get('/configuracao/cidades/', { params: { q: termo } })
    return res.data
  },
}

export default configuracaoService
