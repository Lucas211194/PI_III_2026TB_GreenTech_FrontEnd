<template>
  <button type="button" :class="[variante, 'btn-importar', { compacto }]" @click="aberto = true">
    <span class="material-symbols-outlined">document_scanner</span>{{ rotulo }}
  </button>
  <ImportarNotaModal v-if="aberto" @fechar="aberto = false" @importado="emit('importado', $event)" />
</template>

<script setup>
// Botão "Importar NF" com a janela de importação; usado onde a compra acontece (Estoque, previsão de esgotamento)
import { ref, watch } from 'vue'
import ImportarNotaModal from '@/components/estoque/ImportarNotaModal.vue'

const props = defineProps({
  rotulo: { type: String, default: 'Importar NF' },
  variante: { type: String, default: 'btn-primary' },
  compacto: { type: Boolean, default: false },
  // Abre a janela já ao montar (ex.: link antigo /ocr-notas)
  abrir: { type: Boolean, default: false },
})
const emit = defineEmits(['importado'])
const aberto = ref(false)

watch(() => props.abrir, (valor) => { if (valor) aberto.value = true }, { immediate: true })
</script>

<style scoped>
.btn-importar {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.btn-importar.compacto {
  padding: 0.4rem 0.85rem;
  font-size: 0.85rem;
}

.btn-importar.compacto .material-symbols-outlined {
  font-size: 1.1rem;
}
</style>
