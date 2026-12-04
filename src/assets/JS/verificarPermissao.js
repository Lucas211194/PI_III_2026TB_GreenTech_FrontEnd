import { useAuthStore } from '@/stores/auth'

export async function verificarPermissao() {
  const authStore = useAuthStore()

  if (!authStore.perfil && authStore.token) {
    await authStore.carregarPerfil()
  }

  const usuario = authStore.dadosUsuario

  return {
    isAdmin: Boolean(authStore.isAdmin),
    isGerente: Boolean(authStore.isGerente),
    usuario: usuario || {},
  }
}

export default verificarPermissao