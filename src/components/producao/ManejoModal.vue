<template>
  <ModalFormulario :titulo="`Manejo: ${lote.codigo} · ${lote.cultura_nome}`" largo @fechar="fechar">
    <EstadoCarregamento v-if="carregando && !dados" compacto mensagem="Carregando o manejo do lote..." />

    <template v-else-if="dados">
      <!-- SUGERIDOS PELA FICHA -->
      <section class="bloco">
        <h4><span class="material-symbols-outlined">event_available</span>Sugeridos pela ficha técnica</h4>
        <p class="dica">O sistema não aplica nada sozinho: confirme com a quantidade que foi usada de verdade, ou pule dizendo por quê.</p>

        <EstadoVazio v-if="!dados.pendentes.length" compacto icone="task_alt" texto="Nenhum manejo esperando confirmação." />
        <ul v-else class="pendentes">
          <li v-for="p in dados.pendentes" :key="`${p.item_padrao}-${p.data_prevista}`" :class="{ atrasado: p.atrasado }">
            <div class="pendente-info">
              <strong>{{ p.insumo }} <small v-if="p.mistura" class="tag">mistura</small></strong>
              <small>
                previsto para {{ formatarData(p.data_prevista) }}
                <span v-if="p.dias_atraso > 0" class="atraso">· {{ p.dias_atraso }} {{ p.dias_atraso === 1 ? 'dia' : 'dias' }} atrás</span>
                · sugerido {{ qtd(p.quantidade_sugerida) }} {{ p.unidade }}
              </small>
            </div>

            <template v-if="pulando === chave(p)">
              <input v-model="motivoPulo" type="text" class="campo-linha" placeholder="Por que não foi feito?"
                     :aria-label="`Motivo para pular ${p.insumo}`" />
              <div class="acoes-linha">
                <button type="button" class="btn-outline btn-pequeno" @click="pulando = null">Voltar</button>
                <button type="button" class="btn-primary btn-pequeno" :disabled="enviando || !motivoPulo.trim()" @click="pular(p)">Pular</button>
              </div>
            </template>
            <template v-else>
              <div class="quantidade">
                <input v-model.number="doses[chave(p)]" type="number" min="0" step="any" :aria-label="`Quantidade aplicada de ${p.insumo}`" />
                <span>{{ p.unidade }}</span>
              </div>
              <div class="acoes-linha">
                <button type="button" class="btn-outline btn-pequeno" @click="pulando = chave(p); motivoPulo = ''">Pular</button>
                <button type="button" class="btn-primary btn-pequeno" :disabled="enviando || !(doses[chave(p)] > 0)" @click="confirmar(p)">
                  <span class="material-symbols-outlined">check</span>Aplicado
                </button>
              </div>
            </template>
          </li>
        </ul>
      </section>

      <!-- OUTRA APLICAÇÃO -->
      <section class="bloco">
        <h4><span class="material-symbols-outlined">science</span>Registrar outra aplicação</h4>
        <form class="avulsa" @submit.prevent="registrarAvulsa">
          <div class="form-group produto">
            <label for="manejo-produto">Produto aplicado *</label>
            <select id="manejo-produto" v-model="avulsa.insumo" required>
              <option :value="null" disabled>Escolha a mistura ou o produto</option>
              <optgroup v-if="daFicha.length" :label="`Da ficha de ${lote.cultura_nome}`">
                <option v-for="i in daFicha" :key="i.id" :value="i.id">{{ i.nome }}{{ i.tipo === 'MI' ? ' (mistura)' : '' }}</option>
              </optgroup>
              <optgroup v-if="misturas.length" label="Outras misturas">
                <option v-for="i in misturas" :key="i.id" :value="i.id">{{ i.nome }}</option>
              </optgroup>
              <optgroup label="Produtos individuais">
                <option v-for="i in individuais" :key="i.id" :value="i.id">{{ i.nome }}</option>
              </optgroup>
            </select>
          </div>
          <div class="form-group">
            <label for="manejo-qtd">Quanto foi usado *</label>
            <div class="quantidade">
              <input id="manejo-qtd" v-model.number="avulsa.quantidade" type="number" min="0" step="any" required />
              <span>{{ insumoAvulsa?.unidade || '' }}</span>
            </div>
          </div>
          <div class="form-group">
            <label for="manejo-data">Quando</label>
            <input id="manejo-data" v-model="avulsa.aplicado_em" type="date" :min="lote.data_plantio" :max="hoje" />
          </div>
          <div class="form-group obs">
            <label for="manejo-obs">Observação</label>
            <input id="manejo-obs" v-model="avulsa.observacao" type="text" placeholder="Ex.: reforço depois do calor" />
          </div>

          <div v-if="previa" :class="['previa', { falta: !previa.pode_aplicar }]">
            <span class="rotulo">{{ previa.mistura ? 'Sai do estoque (receita da mistura):' : 'Sai do estoque:' }}</span>
            <ul>
              <li v-for="b in previa.baixas" :key="b.insumo_id" :class="{ falta: b.falta }">
                {{ b.insumo }}: −{{ qtd(b.quantidade) }} {{ b.unidade }}
                <small>(saldo {{ qtd(b.saldo) }}{{ b.falta ? `, faltam ${qtd(b.falta)}` : '' }})</small>
              </li>
            </ul>
          </div>

          <div class="modal-actions">
            <button type="submit" class="btn-primary" :disabled="enviando || !avulsa.insumo || !(avulsa.quantidade > 0) || (previa && !previa.pode_aplicar)">
              Registrar aplicação
            </button>
          </div>
        </form>
      </section>

      <!-- PRÓXIMOS E HISTÓRICO -->
      <section class="bloco duas-colunas">
        <div>
          <h4><span class="material-symbols-outlined">calendar_month</span>Próximos 14 dias</h4>
          <ul v-if="dados.proximos.length" class="lista-simples">
            <li v-for="p in dados.proximos" :key="`${p.item_padrao}-${p.data_prevista}`">
              <span>{{ formatarDataCurta(p.data_prevista) }}</span>{{ p.insumo }} · {{ qtd(p.quantidade_sugerida) }} {{ p.unidade }}
            </li>
          </ul>
          <p v-else class="dica">Nada previsto até a colheita.</p>
        </div>
        <div>
          <h4><span class="material-symbols-outlined">history</span>Aplicações feitas</h4>
          <ul v-if="dados.historico.length" class="lista-simples">
            <li v-for="h in dados.historico.slice(0, 8)" :key="h.id" :title="h.observacao">
              <span>{{ formatarDataCurta(h.aplicado_em || h.data) }}</span>
              <template v-if="h.status === 'PULADO'"><em>Pulado: {{ h.previsto_insumo }}</em> · {{ h.observacao }}</template>
              <template v-else>{{ h.insumo_nome }} · {{ qtd(h.quantidade) }} {{ h.unidade }}
                <small v-if="!h.item_padrao" class="tag">avulsa</small></template>
              <small class="quem">{{ h.funcionario_nome || 'Sistema' }}</small>
            </li>
          </ul>
          <p v-else class="dica">Nenhuma aplicação registrada ainda.</p>
        </div>
      </section>
    </template>
  </ModalFormulario>
</template>

<script setup>
// Manejo do lote: o sistema sugere pela ficha e o operador confirma o que aplicou (mistura ou produto
// individual). Só a confirmação baixa o estoque; mistura baixa cada componente pela receita.
import { computed, onMounted, reactive, ref, watch } from 'vue'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import ModalFormulario from '@/components/ModalFormulario.vue'
import estoqueService from '@/services/estoqueService'
import loteService from '@/services/loteService'
import { formatarData, formatarDataCurta, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { useToastStore } from '@/stores/toast'

const props = defineProps({
  lote: { type: Object, required: true },
  // Ficha da cultura do lote (com insumos_padrao), para listar primeiro os produtos dela
  cultura: { type: Object, default: null },
})
const emit = defineEmits(['fechar', 'alterado'])
const toastStore = useToastStore()

const hoje = new Date().toLocaleDateString('sv-SE')
const dados = ref(null)
const insumos = ref([])
const carregando = ref(false)
const enviando = ref(false)
const alterou = ref(false)
const doses = reactive({})
const pulando = ref(null)
const motivoPulo = ref('')
const avulsa = reactive({ insumo: null, quantidade: null, aplicado_em: hoje, observacao: '' })
const previa = ref(null)

const chave = (p) => `${p.item_padrao}-${p.data_prevista}`
// Doses de adubo são pequenas (0,032 kg): até 3 casas
const qtd = (valor) => parseNumero(valor).toLocaleString('pt-BR', { maximumFractionDigits: 3 })

const idsDaFicha = computed(() => new Set((props.cultura?.insumos_padrao || [])
  .filter((i) => i.fase === 'MANUTENCAO').map((i) => i.insumo)))
const daFicha = computed(() => insumos.value.filter((i) => idsDaFicha.value.has(i.id)))
const misturas = computed(() => insumos.value.filter((i) => i.tipo === 'MI' && !idsDaFicha.value.has(i.id)))
// Mudas não são aplicadas no manejo
const individuais = computed(() => insumos.value.filter((i) => i.tipo !== 'MI' && i.tipo !== 'MU' && !idsDaFicha.value.has(i.id)))
const insumoAvulsa = computed(() => insumos.value.find((i) => i.id === avulsa.insumo) || null)

async function carregar() {
  carregando.value = true
  try {
    dados.value = await loteService.manejos(props.lote.id)
    dados.value.pendentes.forEach((p) => { if (!(chave(p) in doses)) doses[chave(p)] = parseNumero(p.quantidade_sugerida) })
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível carregar o manejo do lote.'))
  } finally {
    carregando.value = false
  }
}

async function executar(acao, sucesso) {
  enviando.value = true
  try {
    await acao()
    toastStore.success(sucesso)
    alterou.value = true
    await carregar()
    return true
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível registrar.'))
    return false
  } finally {
    enviando.value = false
  }
}

function confirmar(p) {
  return executar(() => loteService.aplicar(props.lote.id, {
    insumo: p.insumo_id, quantidade: doses[chave(p)], item_padrao: p.item_padrao, data_prevista: p.data_prevista,
  }), `${p.insumo} aplicado; estoque atualizado.`)
}

async function pular(p) {
  const ok = await executar(() => loteService.pularManejo(props.lote.id, {
    item_padrao: p.item_padrao, data_prevista: p.data_prevista, motivo: motivoPulo.value,
  }), `Manejo de ${p.insumo} pulado.`)
  if (ok) pulando.value = null
}

async function registrarAvulsa() {
  const ok = await executar(() => loteService.aplicar(props.lote.id, { ...avulsa }),
    `${insumoAvulsa.value.nome} registrado; estoque atualizado.`)
  if (ok) Object.assign(avulsa, { insumo: null, quantidade: null, observacao: '' })
}

// Prévia da baixa de cada componente enquanto a pessoa digita
let espera = null
watch(() => [avulsa.insumo, avulsa.quantidade], ([insumo, quantidade]) => {
  clearTimeout(espera)
  if (!insumo || !(quantidade > 0)) { previa.value = null; return }
  espera = setTimeout(async () => {
    try {
      previa.value = await loteService.previaAplicacao({ insumo, quantidade })
    } catch {
      previa.value = null
    }
  }, 300)
})

function fechar() {
  if (enviando.value) return
  if (alterou.value) emit('alterado')
  emit('fechar')
}

onMounted(async () => {
  await Promise.all([carregar(), estoqueService.listarInsumos().then((lista) => { insumos.value = lista }).catch(() => {})])
})
</script>

<style scoped>
.bloco {
  margin-bottom: 1.5rem;
}

.bloco h4 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0 0 0.4rem;
}

.dica {
  margin: 0 0 0.75rem;
  font-size: 0.82rem;
  color: var(--color-text-muted);
}

.pendentes {
  margin: 0;
  padding: 0;
  list-style: none;
}

.pendentes li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
  padding: 0.65rem 0.75rem;
  margin-bottom: 0.5rem;
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.pendentes li.atrasado {
  border-color: var(--color-warning);
  background: var(--color-warning-bg);
}

.pendente-info {
  display: flex;
  flex: 1 1 220px;
  flex-direction: column;
}

.pendente-info small {
  color: var(--color-text-muted);
}

.atraso {
  color: var(--color-warning);
  font-weight: 600;
}

.tag {
  padding: 0.05rem 0.4rem;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.06);
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--color-text-muted);
}

.quantidade {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.quantidade input {
  width: 100px;
}

.pendentes .quantidade input,
.campo-linha {
  padding: 0.4rem 0.5rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 0.9rem;
}

.campo-linha {
  flex: 1 1 200px;
}

.acoes-linha {
  display: flex;
  gap: 0.4rem;
}

.btn-pequeno {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.35rem 0.75rem;
  font-size: 0.85rem;
}

.btn-pequeno .material-symbols-outlined {
  font-size: 1rem;
}

.avulsa {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  gap: 0 0.75rem;
}

.avulsa .produto,
.avulsa .obs,
.avulsa .previa,
.avulsa .modal-actions {
  grid-column: 1 / -1;
}

.avulsa .quantidade input {
  width: 100%;
}

.previa {
  margin-bottom: 0.75rem;
  padding: 0.6rem 0.8rem;
  border-radius: 10px;
  background: rgba(76, 175, 80, 0.08);
  font-size: 0.88rem;
}

.previa.falta {
  background: var(--color-danger-bg);
}

.previa ul {
  margin: 0.3rem 0 0;
  padding-left: 1.1rem;
}

.previa li.falta {
  color: var(--color-danger);
  font-weight: 600;
}

.previa small {
  color: var(--color-text-muted);
}

.rotulo {
  font-weight: 600;
}

.duas-colunas {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 1rem;
}

.lista-simples {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.86rem;
}

.lista-simples li {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding: 0.35rem 0;
  border-bottom: 1px solid var(--color-border);
}

.lista-simples li > span:first-child {
  min-width: 3rem;
  font-weight: 600;
}

.quem {
  margin-left: auto;
  color: var(--color-text-muted);
}
</style>
