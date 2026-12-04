<template>
  <PageLayout title="Culturas" subtitle="Catálogo técnico: o que cada espécie precisa, quanto rende e o que consome por m²">
    <template #header-actions>
      <div class="acoes-cabecalho">
        <BotaoExportarCsv nome="culturas" :secoes="secoesDoCsv" :disabled="!culturasVisiveis.length" />
        <button class="btn-primary" @click="abrirFicha()">
          <span class="material-symbols-outlined">add</span>
          Nova Cultura
        </button>
      </div>
    </template>

    <div class="culturas-container">
      <div class="toolbar">
        <label class="search-box-estoque">
          <span class="material-symbols-outlined search-icon">search</span>
          <input v-model="filtros.busca" class="search-input" type="search" placeholder="Buscar cultura" aria-label="Buscar cultura" />
        </label>
        <label class="filtro-clima" title="Culturas cuja temperatura máxima suportada é maior ou igual ao valor">
          <span class="material-symbols-outlined">device_thermostat</span>
          Tolera acima de
          <input v-model="filtros.tolera_temp_acima_de" type="number" step="0.5" placeholder="—" aria-label="Tolera temperatura acima de (°C)" />
          °C
        </label>
        <label class="filtro-clima" title="Culturas cuja umidade máxima suportada é maior ou igual ao valor">
          <span class="material-symbols-outlined">water_drop</span>
          Tolera acima de
          <input v-model="filtros.tolera_umidade_acima_de" type="number" step="1" min="0" max="100" placeholder="—" aria-label="Tolera umidade acima de (%)" />
          %
        </label>
        <select v-model="filtros.ordering" class="select-ordenar" aria-label="Ordenar culturas">
          <option v-for="op in ORDENACOES" :key="op.valor" :value="op.valor">Ordenar: {{ op.nome }}</option>
        </select>
        <button v-if="temFiltroClima" class="btn-icon" title="Limpar filtros de clima" @click="limparFiltrosClima">
          <span class="material-symbols-outlined">filter_alt_off</span>
        </button>
      </div>

      <EstadoCarregamento v-if="carregando && !culturas.length && !temFiltro" mensagem="Carregando culturas..." />

      <ErroCarregamento v-else-if="erroCarregamento" :mensagem="erroCarregamento" @tentar-novamente="carregarCulturas" />

      <template v-else-if="culturas.length || temFiltro">
        <section class="kpis">
          <div v-for="kpi in kpis" :key="kpi.rotulo" class="resumo-card">
            <div class="resumo-card-label">
              <span class="material-symbols-outlined">{{ kpi.icone }}</span>{{ kpi.rotulo }}
            </div>
            <div class="resumo-card-value">{{ kpi.valor }}</div>
            <div class="kpi-detalhe">{{ kpi.detalhe }}</div>
          </div>
        </section>

        <nav class="filtros" aria-label="Filtrar por categoria">
          <button
            v-for="filtro in chipsCategoria"
            :key="filtro.valor"
            :class="['filtro-btn', { active: (filtros.categoria || 'todas') === filtro.valor }]"
            @click="filtros.categoria = filtro.valor === 'todas' ? '' : filtro.valor"
          >
            {{ filtro.nome }} ({{ filtro.total }})
          </button>
        </nav>

        <div v-if="culturasVisiveis.length" class="culturas-grid">
          <article
            v-for="cultura in culturasVisiveis"
            :key="cultura.id"
            class="cultura-card"
            :style="{ '--cor-categoria': categoriaDe(cultura.categoria).cor }"
          >
            <div class="card-faixa">
              <span class="icone-categoria">
                <span class="material-symbols-outlined">{{ categoriaDe(cultura.categoria).icone }}</span>
              </span>
            </div>

            <div class="card-corpo">
              <div class="card-titulo">
                <div>
                  <h3>{{ cultura.nome_cultura }}</h3>
                  <small class="categoria-nome">{{ categoriaDe(cultura.categoria).nome }} · venda por {{ cultura.unidade_base_nome?.toLowerCase() }}</small>
                </div>
              </div>

              <p class="descricao-curta">{{ cultura.descricao || 'Sem descrição informada.' }}</p>

              <dl class="parametros">
                <div v-for="p in parametros(cultura)" :key="p.rotulo">
                  <dt><span class="material-symbols-outlined">{{ p.icone }}</span>{{ p.rotulo }}</dt>
                  <dd>{{ p.valor }}</dd>
                </div>
              </dl>

              <p v-if="realDe(cultura)" :class="['entrega', { abaixo: realDe(cultura).abaixo }]"
                 :title="`Ficha prevê ${pct(realDe(cultura).esperado_pela_ficha)}% (perda padrão de ${formatarQuantidade(cultura.fator_perda_padrao_pct)}%)`">
                <span class="material-symbols-outlined">{{ realDe(cultura).abaixo ? 'trending_down' : 'verified' }}</span>
                Entrega {{ pct(realDe(cultura).aproveitamento) }}% do esperado
                <small>nas últimas {{ realDe(cultura).colheitas }} colheitas{{ realDe(cultura).abaixo ? ', abaixo do que a ficha prevê' : '' }}</small>
              </p>
              <p v-else class="entrega sem-dado">
                <span class="material-symbols-outlined">hourglass_empty</span>Sem colheitas encerradas ainda
              </p>
            </div>

            <footer class="card-rodape">
              <span :class="['badge', cultura.insumos_padrao.length ? 'badge-good' : 'badge-low']"
                    :title="cultura.insumos_padrao.length ? resumoInsumos(cultura) : 'O plantio desta cultura não dará baixa de insumos'">
                {{ textoInsumos(cultura) }}
              </span>
              <div class="card-actions">
                <button class="btn-icon" title="Editar ficha técnica" @click="abrirFicha(cultura)">
                  <span class="material-symbols-outlined">edit</span>
                </button>
                <button v-if="podeExcluir" class="btn-icon btn-danger" title="Excluir" @click="prepararExclusao(cultura)">
                  <span class="material-symbols-outlined">delete</span>
                </button>
              </div>
            </footer>
          </article>
        </div>

        <p v-else class="painel-vazio">Nenhuma cultura atende a esses filtros.</p>
      </template>

      <EstadoVazio v-else icone="potted_plant" titulo="Nenhuma cultura cadastrada" texto="Cadastre a ficha técnica da primeira cultura para iniciar o plantio.">
        <button class="btn-primary" @click="abrirFicha()">Cadastrar Cultura</button>
      </EstadoVazio>

      <FichaCulturaModal
        v-if="culturaEmEdicao"
        :cultura="culturaEmEdicao.id ? culturaEmEdicao : null"
        @fechar="culturaEmEdicao = null"
        @salvo="aoSalvar"
      />

      <ModalConfirmacao
        :ativo="modalExclusaoAberto"
        titulo="Excluir Cultura"
        :mensagem="mensagemConfirmacaoExclusao"
        texto-confirmar="Excluir"
        texto-cancelar="Cancelar"
        :processando="excluindo"
        @confirmar="confirmarExclusao"
        @cancelar="modalExclusaoAberto = false"
      />
    </div>
  </PageLayout>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BotaoExportarCsv from '@/components/BotaoExportarCsv.vue'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import ErroCarregamento from '@/components/ErroCarregamento.vue'
import FichaCulturaModal from '@/components/FichaCulturaModal.vue'
import ModalConfirmacao from '@/components/ModalConfirmacao.vue'
import PageLayout from '@/components/PageLayout.vue'
import culturaService from '@/services/culturaService'
import { csv } from '@/services/exportarCsv'
import { formatarQuantidade, mensagemDeErro } from '@/services/apiHelpers'
import { CATEGORIAS, categoriaDe } from '@/config/culturas'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'

const authStore = useAuthStore()
const toastStore = useToastStore()
const route = useRoute()
const router = useRouter()

const ORDENACOES = [
  { valor: 'nome', nome: 'Nome (A-Z)' },
  { valor: 'ciclo', nome: 'Ciclo mais curto' },
  { valor: '-ciclo', nome: 'Ciclo mais longo' },
]
const CAMPOS_FILTRO = ['busca', 'categoria', 'tolera_temp_acima_de', 'tolera_umidade_acima_de', 'ordering']
const ORDEM_PADRAO = 'nome'

const filtros = reactive(Object.fromEntries(
  CAMPOS_FILTRO.map((c) => [c, route.query[c] || (c === 'ordering' ? ORDEM_PADRAO : '')]),
))

const culturas = ref([])
const carregando = ref(false)
const erroCarregamento = ref('')
const culturaEmEdicao = ref(null)
const modalExclusaoAberto = ref(false)
const culturaParaExcluir = ref(null)
const excluindo = ref(false)

const podeExcluir = computed(() => Boolean(authStore.isGerente || authStore.isAdmin))
const temFiltroClima = computed(() => filtros.tolera_temp_acima_de !== '' || filtros.tolera_umidade_acima_de !== '')
const temFiltro = computed(() => temFiltroClima.value || Boolean(filtros.busca))

const culturasVisiveis = computed(() =>
  culturas.value.filter((c) => !filtros.categoria || c.categoria === filtros.categoria),
)

const chipsCategoria = computed(() => {
  const contagem = {}
  culturas.value.forEach((c) => { contagem[c.categoria] = (contagem[c.categoria] || 0) + 1 })
  return [
    { valor: 'todas', nome: 'Todas', total: culturas.value.length },
    ...Object.entries(CATEGORIAS)
      .filter(([valor]) => contagem[valor])
      .map(([valor, { nome }]) => ({ valor, nome, total: contagem[valor] })),
  ]
})

const kpis = computed(() => {
  const lista = culturasVisiveis.value
  const ciclos = lista.map((c) => c.tempo_medio_colheita)
  const semInsumos = lista.filter((c) => !c.insumos_padrao.length).length
  const comHistorico = lista.filter(realDe).sort((a, b) => realDe(b).aproveitamento - realDe(a).aproveitamento)
  const melhor = comHistorico[0]
  const pior = comHistorico.length > 1 ? comHistorico[comHistorico.length - 1] : null
  return [
    { rotulo: 'Culturas', icone: 'potted_plant', valor: lista.length,
      detalhe: temFiltro.value ? 'atendem aos filtros' : 'no catálogo' },
    { rotulo: 'Ciclo', icone: 'calendar_month',
      valor: ciclos.length ? `${Math.min(...ciclos)}–${Math.max(...ciclos)} dias` : '—',
      detalhe: 'do mais curto ao mais longo' },
    { rotulo: 'Melhor aproveitamento', icone: 'trending_up',
      valor: melhor ? `${pct(realDe(melhor).aproveitamento)}%` : '—',
      detalhe: melhor
        ? `${melhor.nome_cultura}${pior ? ` · pior: ${pior.nome_cultura} ${pct(realDe(pior).aproveitamento)}%` : ''}`
        : 'sem colheitas encerradas ainda' },
    { rotulo: 'Sem insumos padrão', icone: 'inventory_2', valor: semInsumos,
      detalhe: semInsumos ? 'o plantio não dará baixa no estoque' : 'todas com ficha completa' },
  ]
})

function faixa(min, max, sufixo) {
  return `${formatarQuantidade(min)}–${formatarQuantidade(max)}${sufixo}`
}

function parametros(c) {
  return [
    { rotulo: 'Ciclo', icone: 'calendar_month', valor: `${c.tempo_medio_colheita} dias` },
    { rotulo: 'Temp.', icone: 'device_thermostat', valor: faixa(c.temperatura_minima, c.temperatura_maxima, '°C') },
    { rotulo: 'Umidade', icone: 'water_drop', valor: faixa(c.umidade_minima, c.umidade_maxima, '%') },
    { rotulo: 'Espaçamento', icone: 'grid_4x4',
      valor: `${formatarQuantidade(c.espacamento_entre_plantas_cm)}×${formatarQuantidade(c.espacamento_entre_linhas_cm)} cm` },
    { rotulo: 'Plantas', icone: 'yard', valor: `${formatarQuantidade(c.plantas_por_m2)}/m²` },
    { rotulo: 'Rende', icone: 'scale', valor: `${formatarQuantidade(c.produtividade_media_kg_m2)} kg/m²` },
  ]
}

function textoInsumos(c) {
  const n = c.insumos_padrao.length
  return n ? `${n} ${n === 1 ? 'insumo padrão' : 'insumos padrão'}` : 'Sem insumos padrão'
}

function resumoInsumos(c) {
  return c.insumos_padrao
    .map((i) => `${i.insumo_nome}: ${formatarQuantidade(i.quantidade_por_m2)} ${i.unidade}/m²`)
    .join('\n')
}

const paramsDaConsulta = () =>
  Object.fromEntries(Object.entries(filtros).filter(([campo, valor]) => campo !== 'categoria' && valor !== ''))

const aproveitamento = ref({})
const pct = (fracao) => formatarQuantidade(Math.round(fracao * 1000) / 10)
function realDe(cultura) {
  const real = aproveitamento.value[cultura.id]
  return real ? { ...real, abaixo: real.aproveitamento < real.esperado_pela_ficha - 0.02 } : null
}

function secoesDoCsv() {
  return [{
    colunas: [
      { titulo: 'Cultura', valor: (c) => c.nome_cultura },
      { titulo: 'Categoria', valor: (c) => c.categoria_nome },
      { titulo: 'Ciclo (dias)', valor: (c) => c.tempo_medio_colheita },
      { titulo: 'Temperatura (°C)', valor: (c) => csv.faixa(c.temperatura_minima, c.temperatura_maxima) },
      { titulo: 'Umidade do ar (%)', valor: (c) => csv.faixa(c.umidade_minima, c.umidade_maxima) },
      { titulo: 'Umidade do solo (%)', valor: (c) => csv.faixa(c.umidade_solo_minima, c.umidade_solo_maxima) },
      { titulo: 'Plantas por m²', valor: (c) => csv.numero(c.plantas_por_m2) },
      { titulo: 'Produtividade (kg/m²)', valor: (c) => csv.numero(c.produtividade_media_kg_m2) },
      { titulo: 'Perda padrão (%)', valor: (c) => csv.numero(c.fator_perda_padrao_pct) },
      { titulo: 'Aproveitamento real (%)', valor: (c) => csv.percentual(aproveitamento.value[c.id]?.aproveitamento) },
      { titulo: 'Unidade', valor: (c) => c.unidade_base_nome },
    ],
    itens: culturasVisiveis.value,
  }]
}

async function carregarAproveitamento() {
  try {
    const linhas = await culturaService.aproveitamento()
    aproveitamento.value = Object.fromEntries(linhas.map((l) => [l.cultura_id, l]))
  } catch {
    aproveitamento.value = {}
  }
}

async function carregarCulturas() {
  carregando.value = true
  erroCarregamento.value = ''
  try {
    culturas.value = await culturaService.listar(paramsDaConsulta())
  } catch (err) {
    erroCarregamento.value = mensagemDeErro(err, 'Erro ao carregar o catálogo de culturas.')
  } finally {
    carregando.value = false
  }
}

let espera = null
watch(filtros, () => {
  const query = Object.fromEntries(
    Object.entries(filtros).filter(([campo, valor]) => valor !== '' && !(campo === 'ordering' && valor === ORDEM_PADRAO)),
  )
  router.replace({ query })
  clearTimeout(espera)
  espera = setTimeout(carregarCulturas, 300)
})

function limparFiltrosClima() {
  filtros.tolera_temp_acima_de = ''
  filtros.tolera_umidade_acima_de = ''
}

function abrirFicha(cultura = {}) {
  culturaEmEdicao.value = cultura
}

async function aoSalvar() {
  culturaEmEdicao.value = null
  await carregarCulturas()
}

const mensagemConfirmacaoExclusao = computed(() => (culturaParaExcluir.value
  ? `Excluir a cultura "${culturaParaExcluir.value.nome_cultura}"? Só é possível enquanto ela não tiver lotes; com histórico de plantio, edite a ficha em vez de excluir.`
  : ''))

function prepararExclusao(cultura) {
  culturaParaExcluir.value = cultura
  modalExclusaoAberto.value = true
}

async function confirmarExclusao() {
  excluindo.value = true
  try {
    await culturaService.excluir(culturaParaExcluir.value.id)
    toastStore.success('Cultura excluída.')
    modalExclusaoAberto.value = false
    await carregarCulturas()
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Erro ao excluir cultura.'))
  } finally {
    excluindo.value = false
  }
}

onMounted(() => Promise.all([carregarCulturas(), carregarAproveitamento()]))
</script>

<style scoped>
.culturas-container {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.toolbar,
.acoes-cabecalho {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.kpi-detalhe,
.categoria-nome,
.painel-vazio {
  color: var(--color-text-muted);
}

.toolbar .search-box-estoque {
  width: 220px;
}

.filtro-clima {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.filtro-clima .material-symbols-outlined {
  font-size: 1.1rem;
}

.filtro-clima input {
  width: 4.5rem;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 0.9rem;
}

.select-ordenar {
  padding: 0.7rem 0.9rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
  font-size: 0.9rem;
}

.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: 1rem;
}

.kpi-detalhe {
  font-size: 0.8rem;
  margin-top: 0.25rem;
}

.painel-vazio {
  text-align: center;
  padding: 2rem 0;
}

.card-rodape,
.card-titulo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.icone-categoria {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 10px;
  display: grid;
  place-items: center;
  color: #fff;
}

.filtros {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.culturas-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: 1.25rem;
}

.cultura-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.card-faixa {
  height: 44px;
  background: var(--cor-categoria);
  position: relative;
}

.card-faixa .icone-categoria {
  position: absolute;
  left: 1rem;
  bottom: -18px;
  width: 44px;
  height: 44px;
  background: var(--color-surface);
  color: var(--cor-categoria);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
}

.card-corpo {
  padding: 1.75rem 1rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  flex: 1;
}

.card-titulo {
  align-items: flex-start;
}

.card-titulo h3 {
  font-size: 1.1rem;
  margin: 0;
}

.descricao-curta {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.parametros {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.6rem 0.5rem;
  margin: 0;
  font-size: 0.8rem;
}

.parametros dt {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  color: var(--color-text-muted);
}

.parametros dt .material-symbols-outlined {
  font-size: 1rem;
}

.parametros dd {
  margin: 0.15rem 0 0;
  font-weight: 600;
}

.badge {
  white-space: nowrap;
}

.card-rodape {
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--color-border);
  font-size: 0.85rem;
}

.card-actions {
  display: flex;
  gap: 0.25rem;
}

@media (max-width: 1100px) {
  .toolbar .search-box-estoque {
    width: 100%;
  }
}

@media (max-width: 600px) {
  .kpis {
    grid-template-columns: repeat(2, 1fr);
    gap: 0.75rem;
  }

  .filtro-clima {
    flex: 1;
  }

  .filtros {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .filtros .filtro-btn {
    flex-shrink: 0;
  }
}
.entrega {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3rem;
  margin: 0.75rem 0 0;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--primary-green);
}

.entrega .material-symbols-outlined {
  font-size: 1.05rem;
}

.entrega small {
  flex-basis: 100%;
  padding-left: 1.35rem;
  font-weight: 400;
  color: var(--color-text-muted);
}

.entrega.abaixo {
  color: var(--color-warning);
}

.entrega.sem-dado {
  font-weight: 400;
  color: var(--color-text-muted);
}
</style>
