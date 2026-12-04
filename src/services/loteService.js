import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

export const loteService = {
  async listar(params) {
    const res = await apiClient.get('/lotes/', { params })
    return extrairLista(res.data)
  },

  async obter(id) {
    const res = await apiClient.get(`/lotes/${id}/`)
    return res.data
  },

  async criar(dados) {
    const res = await apiClient.post('/lotes/', dados)
    return res.data
  },

  async previa(dados) {
    const res = await apiClient.post('/producao/preview/', dados)
    return res.data
  },

  async atualizarObservacoes(id, observacoes) {
    const res = await apiClient.patch(`/lotes/${id}/`, { observacoes })
    return res.data
  },

  async registrarPerda(id, dados) {
    const res = await apiClient.post(`/lotes/${id}/registrar_perda/`, dados)
    return res.data
  },

  async listarPerdas(params) {
    const res = await apiClient.get('/perdas/', { params })
    return extrairLista(res.data)
  },

  async resumoPerdas(params) {
    const res = await apiClient.get('/perdas/resumo/', { params })
    return res.data
  },

  async manejos(id) {
    const res = await apiClient.get(`/lotes/${id}/manejos/`)
    return res.data
  },

  async aplicar(id, dados) {
    const res = await apiClient.post(`/lotes/${id}/aplicar/`, dados)
    return res.data
  },

  async pularManejo(id, dados) {
    const res = await apiClient.post(`/lotes/${id}/pular-manejo/`, dados)
    return res.data
  },

  async previaAplicacao(dados) {
    const res = await apiClient.post('/producao/previa-aplicacao/', dados)
    return res.data
  },

  async historico(id) {
    const res = await apiClient.get(`/lotes/${id}/historico/`)
    return res.data
  },

  async cancelar(id) {
    await apiClient.delete(`/lotes/${id}/`)
  },

  async resumo() {
    const res = await apiClient.get('/producao/resumo/')
    return res.data
  },

  async previsaoSafra(params) {
    const res = await apiClient.get('/producao/previsao-safra/', { params })
    return res.data
  },

  async disponibilidade(params) {
    const res = await apiClient.get('/producao/disponibilidade/', { params })
    return res.data
  },

  async capacidade() {
    const res = await apiClient.get('/estrutura/capacidade/')
    return res.data
  },
}

export default loteService
