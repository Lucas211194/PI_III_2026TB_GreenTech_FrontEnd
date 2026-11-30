<template>
  <ModalFormulario titulo="Registrar colheita" @fechar="fechar">
    <form @submit.prevent="salvar">
      <div v-if="opcoes.length > 1 && !loteInicial" class="form-group">
        <label for="colheita-alvo">Lote *</label>
        <select id="colheita-alvo" v-model="alvoId" required>
          <option :value="null" disabled>Escolha o lote</option>
          <option v-for="o in opcoes" :key="o.lote_id" :value="o.lote_id">
            {{ o.codigo }} · {{ o.cultura_nome }} · mesa {{ o.mesa }}{{ o.ordem_id ? ' · colheita em andamento' : '' }}
          </option>
        </select>
      </div>

      <template v-if="alvo">
        <div class="resumo-lote">
          <div><small>Lote</small><strong>{{ alvo.codigo }} · {{ alvo.cultura_nome }}</strong></div>
          <div><small>Esperado</small><strong>{{ formatarQuantidade(alvo.esperado) }} {{ unidadeBase }}</strong></div>
          <div v-if="parseNumero(alvo.colhido_ate_agora)">
            <small>Já colhido</small><strong>{{ formatarQuantidade(alvo.colhido_ate_agora) }} {{ unidadeBase }}</strong>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="colheita-qtd">Quanto foi colhido *</label>
            <input id="colheita-qtd" v-model.number="quantidade" type="number" min="0" :step="passo" required />
          </div>
          <div class="form-group">
            <label for="colheita-medida">Em</label>
            <select id="colheita-medida" v-model="medida">
              <option value="base">{{ unidadeBase === 'kg' ? 'quilos (kg)' : 'unidades' }}</option>
              <option v-for="e in embalagens" :key="e.id" :value="e.id">{{ e.nome }}</option>
            </select>
          </div>
        </div>

        <div v-if="medida === 'base' && embalagens.length" class="form-group">
          <label for="colheita-embalar">Guardar no estoque como</label>
          <select id="colheita-embalar" v-model="embalarEm">
            <option :value="null">A granel ({{ unidadeBase }})</option>
            <option v-for="e in embalagens" :key="e.id" :value="e.id">{{ e.nome }}</option>
          </select>
        </div>

        <p v-if="conversao" class="conversao">
          <span class="material-symbols-outlined">swap_horiz</span>{{ conversao }}
        </p>
        <p class="dica">Informe o total desta colheita; não precisa contar planta por planta.</p>

        <div class="form-row">
          <div class="form-group">
            <label for="colheita-data">Data</label>
            <input id="colheita-data" v-model="data" type="date" :max="hoje" />
          </div>
          <div class="form-group">
            <label for="colheita-obs">Observação</label>
            <input id="colheita-obs" v-model="observacao" type="text" placeholder="Opcional" />
          </div>
        </div>

        <label class="encerrar">
          <input v-model="encerrar" type="checkbox" />
          <span>
            <strong>Última colheita do lote</strong>
            <small>encerra a ordem, calcula a perda e libera a área da mesa</small>
          </span>
        </label>

        <div v-if="encerrar && quantidadeBase > 0" :class="['resultado', { alerta: perdaAcima }]">
          <span class="material-symbols-outlined">{{ perdaAcima ? 'warning' : 'check_circle' }}</span>
          <div>
            Colhido no total: <strong>{{ formatarQuantidade(totalColhido) }} {{ unidadeBase }}</strong>.
            Perda calculada: <strong>{{ formatarQuantidade(perda) }} {{ unidadeBase }} ({{ formatarQuantidade(perdaPct) }}%)</strong>
            <small v-if="parseNumero(alvo.perda_no_cultivo)">
              Inclui {{ formatarQuantidade(alvo.perda_no_cultivo) }} {{ unidadeBase }} perdidos durante o cultivo.
            </small>
            <small v-if="perdaAcima">Acima da perda esperada para a cultura ({{ formatarQuantidade(alvo.fator_perda_padrao_pct) }}%).</small>
          </div>
        </div>
      </template>

      <div class="modal-actions">
        <button type="button" class="btn-outline" :disabled="salvando" @click="fechar">Cancelar</button>
        <button type="submit" class="btn-primary" :disabled="salvando || !alvo || !(quantidade > 0)">
          <span v-if="salvando" class="spinner-sm"></span>
          {{ encerrar ? 'Registrar e encerrar' : 'Registrar colheita' }}
        </button>
      </div>
    </form>
  </ModalFormulario>
</template>

<script setup>
// Colheita na regra do sistema: o total colhido (na unidade da cultura ou em embalagens); se for a última,
// a ordem é encerrada e a perda sai da diferença para o esperado. O backend refaz as mesmas contas.
import { computed, ref, watch } from 'vue'
import ModalFormulario from '@/components/ModalFormulario.vue'
import colheitaService from '@/services/colheitaService'
import { formatarQuantidade, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { rotuloUnidade } from '@/config/culturas'
import { useToastStore } from '@/stores/toast'

const props = defineProps({
  /**
   * Lotes que podem ser colhidos, já no formato do formulário (ver alvoDeColheita em config/producao.js):
   * { lote_id, ordem_id, codigo, cultura_nome, mesa, unidade, esperado, colhido_ate_agora,
   *   perda_no_cultivo, fator_perda_padrao_pct, embalagens: [{ id, nome, quantidade_base, padrao }] }
   */
  opcoes: { type: Array, required: true },
  loteInicial: { type: Number, default: null },
})
const emit = defineEmits(['fechar', 'salvo'])
const toastStore = useToastStore()

const hoje = new Date().toLocaleDateString('sv-SE')
const alvoId = ref(props.loteInicial ?? (props.opcoes.length === 1 ? props.opcoes[0].lote_id : null))
const quantidade = ref(null)
const medida = ref('base')
const embalarEm = ref(null)
const data = ref(hoje)
const observacao = ref('')
const encerrar = ref(false)
const salvando = ref(false)

const alvo = computed(() => props.opcoes.find((o) => o.lote_id === alvoId.value) || null)
const embalagens = computed(() => alvo.value?.embalagens || [])
const unidadeBase = computed(() => rotuloUnidade(alvo.value?.unidade))
const embalagem = (id) => embalagens.value.find((e) => e.id === id) || null
const passo = computed(() => (medida.value === 'base' && unidadeBase.value === 'kg' ? 0.1 : 1))

// Ao trocar de lote: guarda na embalagem padrão da cultura e sugere encerrar se ainda não houve colheita
watch(alvo, (a) => {
  embalarEm.value = a?.embalagens?.find((e) => e.padrao)?.id ?? null
  medida.value = 'base'
  encerrar.value = Boolean(a) && !parseNumero(a.colhido_ate_agora)
}, { immediate: true })

const quantidadeBase = computed(() => {
  const qtd = Number(quantidade.value) || 0
  if (medida.value === 'base') return qtd
  return qtd * parseNumero(embalagem(medida.value)?.quantidade_base)
})

// Mesma regra do backend: embalagens inteiras na embalagem escolhida, a sobra a granel
const conversao = computed(() => {
  if (!(quantidadeBase.value > 0)) return ''
  if (medida.value !== 'base') {
    return `${formatarQuantidade(quantidade.value)} × ${embalagem(medida.value).nome} = ${formatarQuantidade(quantidadeBase.value)} ${unidadeBase.value}`
  }
  const destino = embalagem(embalarEm.value)
  if (!destino) return `${formatarQuantidade(quantidadeBase.value)} ${unidadeBase.value} a granel no estoque`
  const porEmbalagem = parseNumero(destino.quantidade_base)
  const inteiras = Math.floor(quantidadeBase.value / porEmbalagem + 1e-9)
  const sobra = quantidadeBase.value - inteiras * porEmbalagem
  return `Entra no estoque: ${inteiras} × ${destino.nome}` +
    (sobra > 0.0005 ? ` + ${formatarQuantidade(sobra)} ${unidadeBase.value} a granel` : '')
})

const totalColhido = computed(() => parseNumero(alvo.value?.colhido_ate_agora) + quantidadeBase.value)
const perda = computed(() => Math.max(parseNumero(alvo.value?.esperado) - totalColhido.value, 0))
const perdaPct = computed(() => {
  const esperado = parseNumero(alvo.value?.esperado)
  return esperado ? (perda.value * 100) / esperado : 0
})
const perdaAcima = computed(() => perdaPct.value > parseNumero(alvo.value?.fator_perda_padrao_pct, 10))

function fechar() {
  if (!salvando.value) emit('fechar')
}

function payload() {
  const base = {
    data_colheita: data.value, observacao: observacao.value, encerrar: encerrar.value,
    ...(alvo.value.ordem_id ? { ordem: alvo.value.ordem_id } : { lote_id: alvo.value.lote_id }),
  }
  if (medida.value === 'base') {
    return { ...base, quantidade_colhida: quantidade.value, unidade_venda: embalarEm.value }
  }
  return { ...base, unidade_venda: medida.value, quantidade_unidades: quantidade.value }
}

async function salvar() {
  salvando.value = true
  try {
    const colheita = await colheitaService.registrar(payload())
    toastStore.success(encerrar.value
      ? `Colheita do lote ${colheita.lote_codigo} encerrada.`
      : `Colheita parcial do lote ${colheita.lote_codigo} registrada.`)
    emit('salvo', colheita)
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível registrar a colheita.'))
  } finally {
    salvando.value = false
  }
}
</script>

<style scoped>
.resumo-lote {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.03);
}

.resumo-lote div {
  display: flex;
  flex-direction: column;
}

.resumo-lote small,
.dica,
.encerrar small {
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

.conversao {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: -0.25rem 0 0.4rem;
  font-size: 0.9rem;
  color: var(--primary-green);
  font-weight: 600;
}

.dica {
  margin: 0 0 1rem;
}

.encerrar {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.75rem 1rem;
  margin-bottom: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
  cursor: pointer;
}

.encerrar input {
  margin-top: 0.2rem;
}

.encerrar span {
  display: flex;
  flex-direction: column;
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
