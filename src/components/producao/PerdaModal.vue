<template>
  <ModalFormulario :titulo="`Registrar perda: ${lote.codigo}`" estreito @fechar="fechar">
    <form @submit.prevent="salvar">
      <div class="tipo-perda" role="radiogroup" aria-label="Tamanho da perda">
        <label :class="{ ativo: !total }"><input v-model="total" type="radio" :value="false" /> Parcial</label>
        <label :class="{ ativo: total }"><input v-model="total" type="radio" :value="true" /> Perda total</label>
      </div>

      <div v-if="!total" class="form-row">
        <div class="form-group">
          <label for="perda-qtd">Quantidade perdida *</label>
          <input id="perda-qtd" v-model.number="quantidade" type="number" min="0" step="0.1" required />
        </div>
        <div class="form-group">
          <label for="perda-unidade">Em</label>
          <select id="perda-unidade" v-model="unidade">
            <option value="UN">plantas</option>
            <option v-if="lote.unidade_producao === 'KG'" value="KG">quilos (kg)</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label for="perda-motivo">Motivo *</label>
        <select id="perda-motivo" v-model="motivo" required>
          <option v-for="m in MOTIVOS_PERDA" :key="m.valor" :value="m.valor">{{ m.nome }}</option>
        </select>
      </div>
      <div class="form-group">
        <label for="perda-desc">Descrição</label>
        <input id="perda-desc" v-model="descricao" type="text" placeholder="Ex.: ácaro na ponta da bancada" />
      </div>

      <p class="impacto" :class="{ grave: total || perdeTudo }">
        <span class="material-symbols-outlined">{{ total || perdeTudo ? 'heart_broken' : 'trending_down' }}</span>
        <span v-if="total || perdeTudo">O lote é encerrado como perdido e a área da mesa fica livre.</span>
        <span v-else-if="perdaConvertida > 0">
          Produção esperada passa de {{ formatarQuantidade(restante) }} para
          <strong>{{ formatarQuantidade(restante - perdaConvertida) }} {{ unidadeLote }}</strong>; o lote segue em cultivo.
        </span>
        <span v-else>Uma perda parcial reduz a produção esperada sem encerrar o lote.</span>
      </p>

      <label v-if="total || perdeTudo" class="confirmar">
        <input v-model="confirmado" type="checkbox" />
        <span>Confirmo que o lote <strong>{{ lote.codigo }}</strong> será encerrado como perdido</span>
      </label>

      <div class="modal-actions">
        <button type="button" class="btn-outline" :disabled="salvando" @click="fechar">Cancelar</button>
        <button type="submit" class="btn-primary"
                :disabled="salvando || (!total && !(quantidade > 0)) || ((total || perdeTudo) && !confirmado)">
          <span v-if="salvando" class="spinner-sm"></span>
          Registrar perda
        </button>
      </div>
    </form>
  </ModalFormulario>
</template>

<script setup>
// Perda no cultivo. A conversão de plantas para a unidade do lote segue o backend:
// cada planta vale (produção esperada / plantas estimadas).
import { computed, ref } from 'vue'
import ModalFormulario from '@/components/ModalFormulario.vue'
import loteService from '@/services/loteService'
import { formatarQuantidade, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { MOTIVOS_PERDA, rotuloUnidade } from '@/config/culturas'
import { useToastStore } from '@/stores/toast'

const props = defineProps({ lote: { type: Object, required: true } })
const emit = defineEmits(['fechar', 'salvo'])
const toastStore = useToastStore()

const total = ref(false)
const quantidade = ref(null)
const unidade = ref('UN')
const motivo = ref('PRAGA')
const descricao = ref('')
const salvando = ref(false)
// Encerrar o lote como perdido precisa de confirmação explícita (o backend também exige)
const confirmado = ref(false)

const unidadeLote = computed(() => rotuloUnidade(props.lote.unidade_producao))
const restante = computed(() =>
  Math.max(parseNumero(props.lote.expectativa_producao) - parseNumero(props.lote.perda_acumulada), 0))
const perdaConvertida = computed(() => {
  const qtd = Number(quantidade.value) || 0
  if (unidade.value === 'KG') return Math.min(qtd, restante.value)
  const porPlanta = parseNumero(props.lote.expectativa_producao) / Math.max(props.lote.quantidade_plantas_estimada, 1)
  return Math.min(qtd * porPlanta, restante.value)
})
const perdeTudo = computed(() => perdaConvertida.value > 0 && perdaConvertida.value >= restante.value)

function fechar() {
  if (!salvando.value) emit('fechar')
}

async function salvar() {
  salvando.value = true
  try {
    const dados = total.value
      ? { motivo: motivo.value, descricao: descricao.value, total: true }
      : { motivo: motivo.value, descricao: descricao.value, quantidade: quantidade.value, unidade: unidade.value,
          confirmar_encerramento: perdeTudo.value && confirmado.value }
    await loteService.registrarPerda(props.lote.id, dados)
    toastStore.success(`Perda do lote ${props.lote.codigo} registrada.`)
    emit('salvo')
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível registrar a perda.'))
  } finally {
    salvando.value = false
  }
}
</script>

<style scoped>
.tipo-perda {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.tipo-perda label {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.55rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  cursor: pointer;
  font-weight: 500;
}

.tipo-perda label.ativo {
  border-color: var(--primary-green);
  background: rgba(88, 129, 87, 0.08);
  color: var(--primary-green);
}

.tipo-perda input {
  display: none;
}

.impacto {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  padding: 0.75rem 1rem;
  border-radius: 10px;
  background: rgba(188, 108, 37, 0.1);
  color: var(--accent-terracota);
  font-size: 0.9rem;
}

.impacto.grave {
  background: rgba(211, 47, 47, 0.08);
  color: var(--color-danger);
}
.confirmar {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding: 0.6rem 0.75rem;
  margin-bottom: 1rem;
  border: 1px solid var(--color-danger-border, var(--color-border));
  border-radius: 10px;
  background: var(--color-danger-bg);
  color: var(--color-danger);
  font-size: 0.9rem;
  cursor: pointer;
}

.confirmar input {
  margin-top: 0.2rem;
  accent-color: var(--color-danger);
}
</style>
