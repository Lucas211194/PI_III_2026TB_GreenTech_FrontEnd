<template>
  <ModalFormulario titulo="Registrar colheita" estreito @fechar="fechar">
    <form @submit.prevent="salvar">
      <div class="form-group">
        <label for="colheita-lote">Lote *</label>
        <select id="colheita-lote" v-model="loteId" required :disabled="lotes.length === 1">
          <option :value="null" disabled>Escolha o lote</option>
          <option v-for="l in lotes" :key="l.id" :value="l.id">
            {{ l.codigo }} · {{ l.cultura_nome }} · mesa {{ l.mesa }}
          </option>
        </select>
      </div>

      <template v-if="lote">
        <p class="esperado">
          Esperado pela ficha técnica:
          <strong>{{ formatarQuantidade(lote.expectativa_producao) }} {{ unidade }}</strong>
          <small>({{ formatarQuantidade(lote.area_m2) }} m², {{ formatarQuantidade(lote.quantidade_plantas_estimada) }} plantas)</small>
        </p>

        <div class="form-row">
          <div class="form-group">
            <label for="colheita-total">Total colhido ({{ unidade }}) *</label>
            <input id="colheita-total" v-model.number="colhido" type="number" min="0" :step="lote.unidade_producao === 'UN' ? 1 : 0.1" required />
          </div>
          <div class="form-group">
            <label for="colheita-data">Data</label>
            <input id="colheita-data" v-model="data" type="date" :min="lote.data_plantio" :max="hoje" />
          </div>
        </div>
        <p class="dica">Informe só o total da colheita; não precisa contar planta por planta.</p>

        <div v-if="colhido !== '' && colhido !== null" :class="['resultado', { alerta: perdaAcimaDoPadrao }]">
          <span class="material-symbols-outlined">{{ perdaAcimaDoPadrao ? 'warning' : 'check_circle' }}</span>
          <div>
            Perda calculada: <strong>{{ formatarQuantidade(perda) }} {{ unidade }} ({{ formatarQuantidade(percentualPerda) }}%)</strong>
            <small v-if="perdaAcimaDoPadrao">Acima da perda esperada da cultura ({{ formatarQuantidade(perdaPadrao) }}%).</small>
          </div>
        </div>

        <div class="form-group">
          <label for="colheita-obs">Observação</label>
          <input id="colheita-obs" v-model="observacao" type="text" placeholder="Ex.: frutos miúdos na ponta da mesa" />
        </div>
        <p class="aviso">A colheita encerra o lote e libera a área da mesa.</p>
      </template>

      <div class="modal-actions">
        <button type="button" class="btn-outline" :disabled="salvando" @click="fechar">Cancelar</button>
        <button type="submit" class="btn-primary" :disabled="salvando || !lote">
          <span v-if="salvando" class="spinner-sm"></span>
          Registrar colheita
        </button>
      </div>
    </form>
  </ModalFormulario>
</template>

<script setup>
// Colheita na regra do sistema: o operador informa o total colhido na unidade da cultura e a perda sai da
// diferença para o esperado (o backend refaz a mesma conta).
import { computed, ref } from 'vue'
import ModalFormulario from '@/components/ModalFormulario.vue'
import colheitaService from '@/services/colheitaService'
import { formatarQuantidade, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { rotuloUnidade } from '@/config/culturas'
import { useToastStore } from '@/stores/toast'

const props = defineProps({
  // Lotes que podem ser colhidos (em cultivo ou prontos)
  lotes: { type: Array, required: true },
  loteInicial: { type: Number, default: null },
  // { cultura_id: perda padrão em % } para o destaque de perda alta
  perdaPadraoPorCultura: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['fechar', 'salvo'])
const toastStore = useToastStore()

const hoje = new Date().toLocaleDateString('sv-SE') // AAAA-MM-DD no fuso local
const loteId = ref(props.loteInicial ?? (props.lotes.length === 1 ? props.lotes[0].id : null))
const colhido = ref('')
const data = ref(hoje)
const observacao = ref('')
const salvando = ref(false)

const lote = computed(() => props.lotes.find((l) => l.id === loteId.value) || null)
const unidade = computed(() => rotuloUnidade(lote.value?.unidade_producao))
const esperado = computed(() => parseNumero(lote.value?.expectativa_producao))
const perda = computed(() => Math.max(esperado.value - (Number(colhido.value) || 0), 0))
const percentualPerda = computed(() => (esperado.value ? (perda.value * 100) / esperado.value : 0))
const perdaPadrao = computed(() => parseNumero(props.perdaPadraoPorCultura[lote.value?.cultura_id], 10))
const perdaAcimaDoPadrao = computed(() => percentualPerda.value > perdaPadrao.value)

function fechar() {
  if (!salvando.value) emit('fechar')
}

async function salvar() {
  salvando.value = true
  try {
    const colheita = await colheitaService.registrar({
      lote_id: loteId.value, quantidade_colhida: colhido.value, data_colheita: data.value, observacao: observacao.value,
    })
    toastStore.success(`Colheita do lote ${colheita.lote_codigo} registrada.`)
    emit('salvo', colheita)
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível registrar a colheita.'))
  } finally {
    salvando.value = false
  }
}
</script>

<style scoped>
.esperado {
  margin: 0 0 1rem;
  font-size: 0.9rem;
}

.esperado small,
.dica,
.aviso {
  color: var(--color-text-muted);
}

.dica,
.aviso {
  font-size: 0.8rem;
  margin: -0.5rem 0 1rem;
}

.aviso {
  margin: 0 0 0.5rem;
}

.resultado {
  display: flex;
  gap: 0.6rem;
  align-items: flex-start;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
  border-radius: 10px;
  background: rgba(76, 175, 80, 0.1);
  font-size: 0.9rem;
}

.resultado small {
  display: block;
  margin-top: 0.2rem;
}

.resultado.alerta {
  background: rgba(188, 108, 37, 0.12);
  color: var(--accent-terracota);
}
</style>
