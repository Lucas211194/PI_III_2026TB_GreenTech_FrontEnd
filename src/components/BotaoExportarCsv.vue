<template>
  <button
    type="button"
    class="btn-outline btn-exportar-csv"
    :disabled="disabled || gerando"
    :title="titulo"
    @click="exportar"
  >
    <span class="material-symbols-outlined">{{ gerando ? 'hourglass_top' : 'download' }}</span>
    {{ rotulo }}
  </button>
</template>

<script setup>
import { ref } from 'vue'
import { exportarCsv } from '@/services/exportarCsv'
import { mensagemDeErro } from '@/services/apiHelpers'
import { useToastStore } from '@/stores/toast'

const props = defineProps({
  nome: { type: String, required: true },
  secoes: { type: Function, required: true },
  rotulo: { type: String, default: 'Exportar CSV' },
  titulo: { type: String, default: 'Baixar o que esta tela mostra, com os filtros aplicados, em CSV' },
  disabled: { type: Boolean, default: false },
})

const toast = useToastStore()
const gerando = ref(false)

async function exportar() {
  gerando.value = true
  try {
    const total = exportarCsv(props.nome, await props.secoes())
    if (total) {
      toast.success(`CSV baixado com ${total} ${total === 1 ? 'registro' : 'registros'}.`)
    } else {
      toast.warning('Não há dados para exportar com os filtros atuais.')
    }
  } catch (err) {
    toast.error(mensagemDeErro(err, 'Não foi possível gerar o CSV.'))
  } finally {
    gerando.value = false
  }
}
</script>

<style scoped>
.btn-exportar-csv {
  white-space: nowrap;
}

.btn-exportar-csv:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background: transparent;
  color: var(--primary-green);
}
</style>
