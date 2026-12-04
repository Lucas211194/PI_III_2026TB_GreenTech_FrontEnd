import apiClient from '@/services/api'

export const authService = {
  async entrar(username, password) {
    const res = await apiClient.post('/token/', { username, password })
    return res.data
  },

  async sair(refresh) {
    await apiClient.post('/logout/', { refresh })
  },
}

export default authService
