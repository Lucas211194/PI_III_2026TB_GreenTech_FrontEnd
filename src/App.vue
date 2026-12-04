<template>
  <div class="app-root">
    <RouterView />
    <ToastContainer />
    <template v-if="authStore.isAuthenticated && FEATURES.iaChat">
      <button
        v-show="!chatAberto"
        type="button"
        class="btn-abrir-assistente"
        aria-label="Abrir assistente GreenTech"
        title="Assistente GreenTech"
        @click="chatAberto = true"
      >
        <span class="material-symbols-outlined">smart_toy</span>
      </button>
      <ChatAssistantModal v-model="chatAberto" />
    </template>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { RouterView } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import ToastContainer from '@/components/ToastContainer.vue'
import ChatAssistantModal from '@/components/ChatAssistantModal.vue'
import { FEATURES } from '@/config/features'

const authStore = useAuthStore()
const chatAberto = ref(false)

onMounted(() => {
  if (authStore.isAuthenticated) {
    authStore.carregarPerfil()
  }
})
</script>

<style>
.app-root {
  display: flex;
  min-height: 100vh;
}

.btn-abrir-assistente {
  position: fixed;
  right: 1.5rem;
  bottom: 1.5rem;
  z-index: 1040;
  width: 3.5rem;
  height: 3.5rem;
  border: none;
  border-radius: 50%;
  background-color: var(--color-primary, #16a34a);
  color: #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-abrir-assistente:hover {
  filter: brightness(1.1);
}

.btn-abrir-assistente .material-symbols-outlined {
  font-size: 1.75rem;
}
</style>
