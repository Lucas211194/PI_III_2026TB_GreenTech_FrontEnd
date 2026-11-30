<template>
  <div v-if="isOpen" class="sidebar-backdrop" @click="close" aria-hidden="true"></div>

  <aside id="sidebar-nav" :class="['sidebar', { 'mobile-open': isOpen, aberta: !recolhido }]" aria-label="Navegação Principal">
    <div class="sidebar-brand">
      <span class="material-symbols-outlined brand-icon">psychiatry</span>
      <span class="brand-text">GreenTech</span>
      <button type="button" class="btn-recolher" :title="recolhido ? 'Manter o menu aberto' : 'Recolher o menu'"
              :aria-label="recolhido ? 'Manter o menu aberto' : 'Recolher o menu'" @click="alternarRecolhido">
        <span class="material-symbols-outlined">{{ recolhido ? 'left_panel_open' : 'left_panel_close' }}</span>
      </button>
      <button type="button" class="btn-close-mobile" @click="close" aria-label="Fechar menu lateral">
        <span class="material-symbols-outlined" aria-hidden="true">close</span>
      </button>
    </div>

    <nav class="sidebar-nav" @click="handleNavClick">
      <div v-for="(secao, i) in secoes" :key="secao.titulo || i" class="nav-secao">
        <span v-if="secao.titulo" class="nav-titulo">{{ secao.titulo }}</span>
        <RouterLink v-for="item in secao.itens" :key="item.rota" :to="item.rota"
                    :class="['nav-item', { active: ativo(item) }]" :title="tituloDo(item)">
          <span class="icone-item">
            <span class="material-symbols-outlined">{{ item.icone }}</span>
            <span v-if="contador(item)" :class="['ponto', { urgente: urgente(item) }]" aria-hidden="true"></span>
          </span>
          <span class="nav-label">{{ item.nome }}</span>
          <span v-if="contador(item)" :class="['contador', { urgente: urgente(item) }]">{{ contador(item) }}</span>
        </RouterLink>
      </div>
    </nav>

    <div class="sidebar-footer">
      <RouterLink to="/perfil" class="nav-item perfil" active-class="active" @click="close">
        <span class="material-symbols-outlined">account_circle</span>
        <span class="nav-label">{{ nomeUsuario }}</span>
      </RouterLink>
      <button type="button" class="btn-logout" @click="handleLogout">
        <span class="material-symbols-outlined">logout</span>
        <span class="nav-label">Sair</span>
      </button>
    </div>
  </aside>
</template>

<script setup>
// Menu na ordem do ciclo de produção (config/navegacao.js), com contadores do que espera alguém
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { SECOES_MENU } from '@/config/navegacao'
import { usePendencias } from '@/composables/usePendencias'
import { useAuthStore } from '@/stores/auth'
import { useSidebar } from '@/composables/useSidebar'

const authStore = useAuthStore()
const { isOpen, close, recolhido, alternarRecolhido } = useSidebar()
const { pendencias, atualizar } = usePendencias()
const route = useRoute()

const ehGestor = computed(() => Boolean(authStore.isGerente || authStore.isAdmin))
const secoes = computed(() => SECOES_MENU
  .map((secao) => ({ ...secao, itens: secao.itens.filter((item) => !item.soGestor || ehGestor.value) }))
  .filter((secao) => secao.itens.length))
const nomeUsuario = computed(() => {
  const u = authStore.dadosUsuario
  return u.nome_completo || u.first_name || u.username || 'Meu perfil'
})

const TEXTOS = {
  manejos: ['manejo para confirmar', 'manejos para confirmar'],
  colheitas: ['lote para colher', 'lotes para colher'],
  alertas: ['alerta ativo', 'alertas ativos'],
}
// Ativo também nas telas de dentro (ex.: /producao/lote/12 acende Produção)
const ativo = (item) => route.path === item.rota || route.path.startsWith(`${item.rota}/`) || route.meta.menu === item.rota
const contador = (item) => (item.pendencia ? pendencias[item.pendencia].total : 0)
const urgente = (item) => Boolean(item.pendencia && pendencias[item.pendencia].urgente)
function tituloDo(item) {
  const total = contador(item)
  if (!total) return item.nome
  const [um, varios] = TEXTOS[item.pendencia]
  return `${item.nome}: ${total} ${total === 1 ? um : varios}`
}

// Contadores: ao abrir, a cada troca de tela e a cada minuto
let relogio = null
onMounted(() => {
  atualizar()
  relogio = setInterval(atualizar, 60000)
})
onUnmounted(() => clearInterval(relogio))
watch(() => route.path, () => atualizar())

// Fecha o menu mobile ao navegar (clique em qualquer link do nav)
function handleNavClick(event) {
  if (event.target.closest('a')) close()
}

async function handleLogout() {
  close()
  await authStore.logout()
}
</script>

<style scoped>
.sidebar {
  /* Recolhida por padrão (só ícones); expande no hover. Mesmos tokens do layout global. */
  position: fixed;
  top: 0;
  left: 0;
  height: 100vh;
  width: var(--sidebar-collapsed-width, 85px);
  padding: 0; /* anula o padding do .sidebar global (03-layout.css) */
  background-color: var(--color-surface, #ffffff);
  border-right: 1px solid var(--color-border, #e2e8f0);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  z-index: 1000;
  transition:
    width 0.3s ease,
    transform 0.3s ease,
    box-shadow 0.3s ease;
}

.sidebar:hover,
.sidebar.aberta,
.sidebar:has(:focus-visible) {
  width: var(--sidebar-expanded-width, 260px);
  box-shadow: 4px 0 20px rgba(0, 0, 0, 0.08);
}

/* Textos só aparecem com a sidebar expandida */
.brand-text,
.nav-label {
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.sidebar:hover .brand-text,
.sidebar.aberta .brand-text,
.sidebar:hover .nav-label,
.sidebar.aberta .nav-label,
.sidebar:has(:focus-visible) .brand-text,
.sidebar:has(:focus-visible) .nav-label {
  opacity: 1;
}

.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1.5rem 26px; /* ícone centralizado na sidebar recolhida (85px) */
  border-bottom: 1px solid var(--color-border, #e2e8f0);
  white-space: nowrap;
}

.brand-icon {
  font-size: 2rem;
  color: var(--color-primary, #16a34a);
  flex-shrink: 0;
}

.brand-text {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--color-text, #1e293b);
  letter-spacing: -0.025em;
}

/* Fixa aberta: ocupa o espaço dela (o conteúdo anda para o lado), sem sombra de gaveta */
.sidebar.aberta {
  box-shadow: none;
}

.btn-recolher {
  margin-left: auto;
  display: flex;
  padding: 0.2rem;
  border: none;
  border-radius: 6px;
  background: none;
  color: var(--color-text-muted, #64748b);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.btn-recolher:hover {
  background: var(--color-background, #f8fafc);
  color: var(--color-text, #1e293b);
}

.sidebar:hover .btn-recolher,
.sidebar.aberta .btn-recolher,
.btn-recolher:focus-visible {
  opacity: 1;
}

.btn-close-mobile {
  display: none;
  margin-left: auto;
  background: none;
  border: none;
  color: var(--color-text-muted, #64748b);
  cursor: pointer;
  padding: 0;
}

.sidebar-backdrop {
  display: none;
}

.sidebar-nav {
  flex: 1;
  padding: 0.75rem 12px;
  overflow-x: hidden;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.nav-secao {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

/* Título da seção: aparece com a sidebar aberta; recolhida, vira uma linha divisória */
.nav-titulo {
  position: relative;
  height: 1.1rem;
  padding: 0 19px;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
  color: transparent;
  transition: color 0.2s ease;
}

.nav-titulo::before {
  content: '';
  position: absolute;
  left: 19px;
  right: 19px;
  top: 50%;
  border-top: 1px solid var(--color-border, #e2e8f0);
  transition: opacity 0.2s ease;
}

.sidebar:hover .nav-titulo,
.sidebar.aberta .nav-titulo,
.sidebar:has(:focus-visible) .nav-titulo {
  color: var(--color-text-muted, #64748b);
}

.sidebar:hover .nav-titulo::before,
.sidebar.aberta .nav-titulo::before,
.sidebar:has(:focus-visible) .nav-titulo::before {
  opacity: 0;
}

.icone-item {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
}

/* Recolhida: um ponto sobre o ícone; aberta: o número ao lado do nome */
.ponto {
  position: absolute;
  top: -2px;
  right: -3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 2px solid var(--color-surface, #fff);
  background: var(--primary-green, #3a5a40);
  transition: opacity 0.2s ease;
}

.contador {
  margin-left: auto;
  min-width: 1.4rem;
  padding: 0.05rem 0.45rem;
  border-radius: 999px;
  background: rgba(58, 90, 64, 0.12);
  color: var(--primary-green, #3a5a40);
  font-size: 0.75rem;
  font-weight: 700;
  text-align: center;
  opacity: 0;
  transition: opacity 0.2s ease;
}

.ponto.urgente {
  background: var(--color-warning, #bc6c25);
}

.contador.urgente {
  background: var(--color-warning-bg, rgba(188, 108, 37, 0.15));
  color: var(--color-warning, #bc6c25);
}

.sidebar:hover .contador,
.sidebar.aberta .contador,
.sidebar:has(:focus-visible) .contador {
  opacity: 1;
}

.sidebar:hover .ponto,
.sidebar.aberta .ponto,
.sidebar:has(:focus-visible) .ponto {
  opacity: 0;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 19px; /* 12px do nav + 19px = ícone centralizado em 85px */
  white-space: nowrap;
  border-radius: var(--radius-md, 8px);
  color: var(--color-text-muted, #64748b);
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 500;
  transition: all 0.2s ease;
}

.nav-item .material-symbols-outlined {
  font-size: 1.35rem;
  flex-shrink: 0;
}

.nav-item:hover {
  background-color: var(--color-background, #f8fafc);
  color: var(--color-text, #1e293b);
}

.nav-item.active {
  background-color: rgba(22, 163, 74, 0.1);
  color: var(--color-primary, #16a34a);
  font-weight: 600;
}

.sidebar-footer {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0.75rem 12px;
  border-top: 1px solid var(--color-border, #e2e8f0);
}

.perfil .nav-label {
  overflow: hidden;
  text-overflow: ellipsis;
}

.btn-logout {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.65rem 19px;
  white-space: nowrap;
  border: none;
  background: none;
  border-radius: var(--radius-md, 8px);
  color: var(--color-danger, #ef4444);
  font-size: 0.9rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.btn-logout:hover {
  background-color: rgba(239, 68, 68, 0.08);
}

/* --- MOBILE: sidebar vira gaveta, aberta pelo MobileMenuButton --- */
@media (max-width: 768px) {
  .btn-recolher {
    display: none;
  }

  .sidebar {
    width: var(--sidebar-expanded-width, 260px);
    transform: translateX(-100%);
  }

  .sidebar.mobile-open {
    transform: translateX(0);
    box-shadow: 5px 0 20px rgba(0, 0, 0, 0.2);
  }

  .brand-text,
  .nav-label,
  .contador {
    opacity: 1;
  }

  .nav-titulo {
    color: var(--color-text-muted, #64748b);
  }

  .nav-titulo::before,
  .ponto {
    opacity: 0;
  }

  .btn-close-mobile {
    display: flex;
  }

  .sidebar-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.35);
    z-index: 999;
  }
}
</style>