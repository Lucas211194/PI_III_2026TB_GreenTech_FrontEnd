import apiClient from '@/services/api'
import { extrairLista } from '@/services/apiHelpers'

export const funcionarioService = {
  async obterPerfil() {
    const res = await apiClient.get('/funcionarios/me/')
    return res.data
  },

  async atualizarPerfil(dados) {
    const res = await apiClient.patch('/funcionarios/me/', dados)
    return res.data
  },

  async alterarSenha(dados) {
    const res = await apiClient.post('/funcionarios/me/alterar-senha/', dados)
    return res.data
  },

  async listar() {
    const res = await apiClient.get('/funcionarios/')
    return extrairLista(res.data)
  },

  async listarAuditoria() {
    const res = await apiClient.get('/funcionarios/auditoria/')
    return extrairLista(res.data)
  },
}

export default funcionarioService