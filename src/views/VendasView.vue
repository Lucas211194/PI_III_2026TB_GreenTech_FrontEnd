<template>
  <PageLayout title="Produto e vendas" subtitle="O que foi colhido e está em estoque, as vendas e se dá para atender um pedido">
    <div class="vendas">
      <DisponibilidadeConsulta :culturas="culturas" />
      <ProdutoColhidoPainel :pode-gerenciar="podeGerenciar" />
    </div>
  </PageLayout>
</template>

<script setup>
// Ponto de quem vende: consulta de pedido (estoque + colheita prevista), saldos por embalagem, venda e perda
import { computed, onMounted, ref } from 'vue'
import PageLayout from '@/components/PageLayout.vue'
import DisponibilidadeConsulta from '@/components/estoque/DisponibilidadeConsulta.vue'
import ProdutoColhidoPainel from '@/components/estoque/ProdutoColhidoPainel.vue'
import culturaService from '@/services/culturaService'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const podeGerenciar = computed(() => Boolean(authStore.isGerente || authStore.isAdmin))
const culturas = ref([])

onMounted(async () => {
  culturas.value = await culturaService.listar().catch(() => [])
})
</script>

<style scoped>
.vendas {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
</style>
