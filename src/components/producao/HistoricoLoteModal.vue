<template>
  <ModalFormulario :titulo="`Histórico do lote ${lote.codigo}`" @fechar="emit('fechar')">
    <EstadoCarregamento v-if="carregando" compacto mensagem="Carregando histórico..." />
    <p v-else-if="erro" class="erro">{{ erro }}</p>
    <ol v-else class="linha-do-tempo">
      <li v-for="(evento, i) in eventos" :key="i" :class="`evento-${grupo(evento.tipo)}`">
        <span class="marcador material-symbols-outlined">{{ ICONES[grupo(evento.tipo)] }}</span>
        <div>
          <strong>{{ evento.tipo_nome }}</strong>
          <p>{{ evento.descricao }}</p>
          <small>{{ formatarDataHora(evento.data_hora, { ano: false }) }} · {{ evento.usuario }}</small>
        </div>
      </li>
    </ol>
  </ModalFormulario>
</template>

<script setup>
// Linha do tempo do lote: plantio, baixas de insumo (plantio e manejo), alterações, perda e colheita
import { onMounted, ref } from 'vue'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import ModalFormulario from '@/components/ModalFormulario.vue'
import loteService from '@/services/loteService'
import { formatarDataHora, mensagemDeErro } from '@/services/apiHelpers'

const props = defineProps({ lote: { type: Object, required: true } })
const emit = defineEmits(['fechar'])

const ICONES = { plantio: 'potted_plant', baixa: 'inventory_2', colheita: 'agriculture', perda: 'heart_broken',
  outro: 'edit_note' }
const eventos = ref([])
const carregando = ref(true)
const erro = ref('')

function grupo(tipo) {
  if (tipo === 'PLANTIO') return 'plantio'
  if (tipo.startsWith('SAIDA') || tipo === 'ESTORNO') return 'baixa'
  if (tipo === 'COLHEITA') return 'colheita'
  if (tipo === 'PERDA') return 'perda'
  return 'outro'
}

onMounted(async () => {
  try {
    eventos.value = await loteService.historico(props.lote.id)
  } catch (err) {
    erro.value = mensagemDeErro(err, 'Não foi possível carregar o histórico.')
  } finally {
    carregando.value = false
  }
})
</script>

<style scoped>
.linha-do-tempo {
  list-style: none;
  margin: 0;
  padding: 0 0 0 0.5rem;
  border-left: 2px solid var(--color-border);
}

.linha-do-tempo li {
  position: relative;
  display: flex;
  gap: 0.75rem;
  padding: 0 0 1rem 1rem;
}

.marcador {
  position: absolute;
  left: -1.05rem;
  width: 1.9rem;
  height: 1.9rem;
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-size: 1.05rem;
  background: var(--color-surface);
  border: 2px solid var(--color-border);
}

.linha-do-tempo li > div {
  margin-left: 1.25rem;
}

.linha-do-tempo p {
  margin: 0.15rem 0;
  font-size: 0.9rem;
}

.linha-do-tempo small,
.erro {
  color: var(--color-text-muted);
}

.evento-plantio .marcador,
.evento-colheita .marcador {
  color: var(--primary-green);
  border-color: var(--primary-green);
}

.evento-baixa .marcador {
  color: var(--accent-terracota);
}

.evento-perda .marcador {
  color: var(--color-danger);
  border-color: var(--color-danger);
}
</style>
