<template>
  <ModalFormulario titulo="Novo lote de produção" largo @fechar="fechar">
    <form class="novo-lote" @submit.prevent="plantar">
      <div class="campos">
        <div class="form-group">
          <label for="lote-cultura">Cultura *</label>
          <select id="lote-cultura" v-model="form.cultura_id" required>
            <option :value="null" disabled>Escolha a cultura</option>
            <option v-for="c in culturas" :key="c.id" :value="c.id">{{ c.nome_cultura }} ({{ c.tempo_medio_colheita }} dias)</option>
          </select>
        </div>

        <div class="form-group">
          <label for="lote-mesa">Mesa *</label>
          <select id="lote-mesa" v-model="form.mesa_id" required>
            <option :value="null" disabled>Escolha a mesa</option>
            <optgroup v-for="estufa in capacidade" :key="estufa.estufa_id" :label="estufa.estufa">
              <option v-for="m in estufa.mesas" :key="m.mesa_id" :value="m.mesa_id"
                      :disabled="m.status_mesa === 'manutencao' || parseNumero(m.area_livre) <= 0">
                {{ m.mesa }} · {{ rotuloMesa(m) }}
              </option>
            </optgroup>
          </select>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="lote-area">Área (m²) *</label>
            <input id="lote-area" v-model.number="form.area_m2" type="number" min="0.01" step="0.5" required />
            <small v-if="mesaSelecionada" class="dica">{{ formatarQuantidade(mesaSelecionada.area_livre) }} m² livres nesta mesa</small>
          </div>
          <div class="form-group">
            <label for="lote-data">Data do plantio *</label>
            <input id="lote-data" v-model="form.data_plantio" type="date" :max="hoje" required />
          </div>
        </div>

        <div class="form-group">
          <label for="lote-obs">Observações</label>
          <input id="lote-obs" v-model="form.observacoes" type="text" placeholder="Ex.: mudas do fornecedor X" />
        </div>
      </div>

      <aside class="previa" aria-live="polite">
        <h4>Prévia do plantio</h4>
        <p v-if="!podeConsultar" class="dica">Escolha cultura, mesa e área para ver o que o plantio vai gerar.</p>
        <p v-else-if="consultando && !previa" class="dica">Calculando...</p>
        <template v-else-if="previa">
          <dl v-if="previa.estimativa" class="numeros">
            <div><dt>Plantas</dt><dd>{{ formatarQuantidade(previa.estimativa.plantas) }}</dd></div>
            <div>
              <dt>Colheita prevista</dt>
              <dd>{{ formatarData(previa.estimativa.data_colheita_estimada) }}</dd>
              <small v-if="previa.estimativa.janela_dias">colhe por ~{{ previa.estimativa.janela_dias }} dias</small>
            </div>
            <div>
              <dt>Produção esperada</dt>
              <dd>{{ formatarQuantidade(previa.estimativa.expectativa_ajustada) }} {{ rotuloUnidade(previa.estimativa.unidade) }}</dd>
              <small>faixa {{ formatarQuantidade(previa.estimativa.expectativa_minima) }}–{{ formatarQuantidade(previa.estimativa.expectativa_maxima) }}</small>
            </div>
          </dl>
          <p v-if="previa.estimativa" class="dica">{{ textoAproveitamento(previa.estimativa) }}</p>

          <h5>Insumos baixados no plantio</h5>
          <ul v-if="previa.insumos.length" class="insumos">
            <li v-for="i in previa.insumos" :key="i.insumo_id" :class="{ faltando: faltaDe(i.insumo_id) }">
              <span>{{ i.insumo }}<small v-if="i.mistura"> (mistura)</small></span>
              <strong>{{ formatarQuantidade(i.quantidade) }} {{ i.unidade }}</strong>
            </li>
          </ul>
          <p v-else class="dica">A ficha técnica desta cultura não tem insumos de plantio.</p>

          <ul v-if="previa.problemas.length" class="problemas">
            <li v-for="p in previa.problemas" :key="p">
              <span class="material-symbols-outlined">error</span>{{ p }}
            </li>
          </ul>
        </template>
      </aside>

      <div class="modal-actions acoes">
        <button type="button" class="btn-outline" :disabled="salvando" @click="fechar">Cancelar</button>
        <button type="submit" class="btn-primary" :disabled="salvando || !previa?.pode_plantar || consultando">
          <span v-if="salvando" class="spinner-sm"></span>
          Plantar e baixar insumos
        </button>
      </div>
    </form>
  </ModalFormulario>
</template>

<script setup>
// Plantio com prévia: o backend calcula plantas, produção e insumos a cada mudança, sem gravar.
import { computed, reactive, ref, watch } from 'vue'
import ModalFormulario from '@/components/ModalFormulario.vue'
import loteService from '@/services/loteService'
import { formatarData, formatarQuantidade, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { rotuloUnidade } from '@/config/culturas'
import { useToastStore } from '@/stores/toast'

const props = defineProps({
  culturas: { type: Array, required: true },
  // Resposta de /estrutura/capacidade/: estufas com as mesas e a área livre de cada uma
  capacidade: { type: Array, required: true },
  mesaInicial: { type: Number, default: null },
})
const emit = defineEmits(['fechar', 'salvo'])
const toastStore = useToastStore()

const hoje = new Date().toLocaleDateString('sv-SE')
const mesas = computed(() => props.capacidade.flatMap((e) => e.mesas))
const livreDe = (id) => parseNumero(mesas.value.find((m) => m.mesa_id === id)?.area_livre)

const form = reactive({
  cultura_id: null,
  mesa_id: props.mesaInicial,
  area_m2: props.mesaInicial ? livreDe(props.mesaInicial) : null,
  data_plantio: hoje,
  observacoes: '',
})
const previa = ref(null)
const consultando = ref(false)
const salvando = ref(false)

const mesaSelecionada = computed(() => mesas.value.find((m) => m.mesa_id === form.mesa_id) || null)
const podeConsultar = computed(() => form.cultura_id && form.mesa_id && form.area_m2 > 0 && form.data_plantio)

function rotuloMesa(m) {
  if (m.status_mesa === 'manutencao') return 'em manutenção'
  const livre = parseNumero(m.area_livre)
  return livre > 0 ? `${formatarQuantidade(livre)} de ${formatarQuantidade(m.area_total)} m² livres` : 'sem área livre'
}

function textoAproveitamento(e) {
  const pct = formatarQuantidade(parseNumero(e.aproveitamento) * 100)
  const ficha = `${formatarQuantidade(e.expectativa)} ${rotuloUnidade(e.unidade)}`
  if (e.origem_aproveitamento === 'modelo') {
    return `Previsão do modelo treinado com ${e.lotes_no_historico} colheitas desta cultura, considerando a época do plantio: ` +
      `deve render ${pct}% dos ${ficha} da ficha.`
  }
  return e.origem_aproveitamento === 'historico'
    ? `Ajustada pelo histórico: as últimas ${e.lotes_no_historico} colheitas renderam ${pct}% do esperado pela ficha (${ficha}).`
    : `Sem histórico ainda: desconta a perda padrão da ficha (rende ${pct}% de ${ficha}).`
}

const faltaDe = (insumoId) => previa.value?.faltantes.some((f) => f.insumo_id === insumoId)

// Trocar de mesa sugere a área livre inteira dela
watch(() => form.mesa_id, (id) => { if (id) form.area_m2 = livreDe(id) })

let espera = null
let consulta = 0
watch(form, () => {
  clearTimeout(espera)
  if (!podeConsultar.value) {
    previa.value = null
    return
  }
  consultando.value = true
  espera = setTimeout(async () => {
    const minha = ++consulta
    try {
      const resultado = await loteService.previa(form)
      if (minha === consulta) previa.value = resultado // ignora respostas de consultas antigas
    } catch (err) {
      if (minha === consulta) previa.value = { insumos: [], faltantes: [], problemas: [mensagemDeErro(err)], pode_plantar: false }
    } finally {
      if (minha === consulta) consultando.value = false
    }
  }, 350)
}, { immediate: true })

function fechar() {
  if (!salvando.value) emit('fechar')
}

async function plantar() {
  salvando.value = true
  try {
    const lote = await loteService.criar(form)
    toastStore.success(`Lote ${lote.codigo} plantado; insumos baixados do estoque.`)
    emit('salvo', lote)
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível plantar.'))
  } finally {
    salvando.value = false
  }
}
</script>

<style scoped>
.novo-lote {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 0 1.5rem;
}

.acoes {
  grid-column: 1 / -1;
}

.dica {
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

.previa {
  padding: 1rem;
  border-radius: 12px;
  background: rgba(88, 129, 87, 0.07);
  margin-bottom: 1rem;
}

.previa h4 {
  margin: 0 0 0.75rem;
}

.previa h5 {
  margin: 1rem 0 0.4rem;
  font-size: 0.85rem;
}

.numeros {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
  margin: 0 0 0.5rem;
}

.numeros dt {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.numeros dd {
  margin: 0.15rem 0 0;
  font-weight: 700;
  color: var(--primary-green);
}

.numeros small {
  display: block;
  font-size: 0.72rem;
  color: var(--color-text-muted);
}

.insumos,
.problemas {
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 0.85rem;
}

.insumos li {
  display: flex;
  justify-content: space-between;
  padding: 0.3rem 0;
  border-bottom: 1px dashed var(--color-border);
}

.insumos li.faltando {
  color: var(--color-danger);
}

.problemas {
  margin-top: 0.75rem;
  color: var(--color-danger);
}

.problemas li {
  display: flex;
  gap: 0.35rem;
  align-items: flex-start;
  margin-bottom: 0.3rem;
}

.problemas .material-symbols-outlined {
  font-size: 1.1rem;
}

@media (max-width: 700px) {
  .novo-lote {
    grid-template-columns: 1fr;
  }
}
</style>
