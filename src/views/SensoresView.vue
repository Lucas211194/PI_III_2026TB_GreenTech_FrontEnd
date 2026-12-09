<template>
  <PageLayout title="Monitoramento de Sensores" subtitle="Clima e solo de cada mesa, comparados com a faixa ideal da cultura">
    <template #header-actions>
      <BotaoExportarCsv nome="sensores" :secoes="secoesDoCsv" :disabled="!leiturasFiltradas.length" />
      <button class="btn-outline btn-com-icone" :disabled="carregando" @click="carregarDados">
        <span class="material-symbols-outlined" :class="{ 'anim-spin': carregando }">refresh</span>Atualizar
      </button>
    </template>

    <div class="sensores">
      <EstadoCarregamento v-if="carregando && leiturasClima.length === 0" mensagem="Carregando dados dos sensores climáticos..." />

      <ErroCarregamento
        v-else-if="erroCarregamento && leiturasClima.length === 0"
        :mensagem="erroCarregamento"
        @tentar-novamente="carregarDados"
      />

      <template v-else>
        <section class="visao-geral">
          <div class="bloco">
            <span class="rotulo"><span class="material-symbols-outlined">monitor_heart</span>Situação das mesas</span>
            <div class="contagem">
              <span class="contador normal"><strong>{{ contagem.normal }}</strong>Normal</span>
              <span class="contador atencao"><strong>{{ contagem.atencao }}</strong>Atenção</span>
              <span class="contador critico"><strong>{{ contagem.critico }}</strong>Crítico</span>
            </div>
          </div>

          <div class="bloco">
            <span class="rotulo"><span class="material-symbols-outlined">schedule</span>Última leitura</span>
            <strong class="numero">{{ leiturasFiltradas.length ? tempoRelativo(leiturasFiltradas[0].data_registro) : '—' }}</strong>
            <small>{{ leiturasFiltradas.length ? formatarDataHora(leiturasFiltradas[0].data_registro) : 'Nenhuma leitura registrada' }}</small>
          </div>

          <div class="bloco">
            <span class="rotulo"><span class="material-symbols-outlined">sensors</span>Mesas com sensor</span>
            <strong class="numero">{{ ultimasPorMesa.length }} <small>de {{ mesasDoFiltro.length }}</small></strong>
            <small>{{ ultimasPorMesa.some((l) => l.simulado) ? 'Leituras vindas do simulador' : 'Leituras dos sensores das mesas' }}</small>
          </div>

          <div class="bloco">
            <label class="rotulo" for="filtro-estufa"><span class="material-symbols-outlined">warehouse</span>Estufa</label>
            <select id="filtro-estufa" v-model="filtroEstufaId" class="select-filtro">
              <option value="">Todas as estufas</option>
              <option v-for="estufa in estufas" :key="estufa.id" :value="estufa.id">{{ estufa.nome_setor }}</option>
            </select>
          </div>
        </section>

        <EstadoVazio v-if="!ultimasPorMesa.length" icone="sensors" texto="Nenhuma leitura de sensor para esta estufa." />

        <section v-for="grupo in porEstufa" :key="grupo.estufa" class="estufa">
          <h3><span class="material-symbols-outlined">warehouse</span>{{ grupo.estufa }}</h3>
          <div class="grade-mesas">
            <CartaoMesaSensor
              v-for="leitura in grupo.leituras"
              :key="leitura.mesa_id"
              :mesa="obterIdentificacaoMesa(leitura.mesa_id).replace(/^Mesa\s*/, '')"
              :leitura="leitura"
              :historico="historicoPorMesa.get(leitura.mesa_id) || []"
            />
          </div>
        </section>

        <section v-if="ultimasPorMesa.length" class="painel">
          <header class="painel-topo">
            <h3><span class="material-symbols-outlined">show_chart</span>Tendência</h3>
            <div class="controles">
              <div class="seletor" role="group" aria-label="Parâmetro do gráfico">
                <button v-for="(p, chave) in PARAMETROS" :key="chave" type="button" :class="{ ativo: parametro === chave }"
                        @click="parametro = chave">{{ p.nome }}</button>
              </div>
              <div class="seletor" role="group" aria-label="Período do gráfico">
                <button v-for="(p, chave) in PERIODOS" :key="chave" type="button" :class="{ ativo: periodo === chave }"
                        @click="periodo = chave">{{ p.nome }}</button>
              </div>
              <select v-model="mesaTendencia" class="select-filtro" aria-label="Mesa do gráfico">
                <option value="">Todas as mesas</option>
                <option v-for="l in ultimasPorMesa" :key="l.mesa_id" :value="String(l.mesa_id)">{{ obterIdentificacaoMesa(l.mesa_id) }}</option>
              </select>
            </div>
          </header>
          <GraficoTendencia
            :series="seriesTendencia"
            :faixa="faixaTendencia"
            :unidade="PARAMETROS[parametro].unidade"
            :titulo="`${PARAMETROS[parametro].nome} por mesa, ${PERIODOS[periodo].nome}`"
          />
          <small class="nota">
            {{ faixaTendencia
              ? `Área sombreada: faixa ideal de ${formatarNumero(faixaTendencia.minima)} a ${formatarNumero(faixaTendencia.maxima)} ${PARAMETROS[parametro].unidade}.`
              : 'As mesas têm faixas ideais diferentes: escolha uma mesa para ver a faixa sombreada.' }}
          </small>
        </section>

        <section class="historico">
          <div class="toolbar-historico">
            <h3><span class="material-symbols-outlined">history</span>Histórico de leituras</h3>
            <div class="filtros">
              <select v-model="filtrosHistorico.mesa" class="select-filtro" aria-label="Filtrar histórico por mesa">
                <option value="">Todas as mesas</option>
                <option v-for="l in ultimasPorMesa" :key="l.mesa_id" :value="String(l.mesa_id)">{{ obterIdentificacaoMesa(l.mesa_id) }}</option>
              </select>
              <select v-model="filtrosHistorico.situacao" class="select-filtro" aria-label="Filtrar histórico por situação">
                <option value="">Qualquer situação</option>
                <option v-for="(rotulo, chave) in ROTULOS_STATUS" :key="chave" :value="chave">{{ rotulo }}</option>
              </select>
            </div>
          </div>

          <div class="tabela-card">
            <table v-if="historicoFiltrado.length" class="tabela-padrao">
              <thead>
                <tr>
                  <th>Data / Hora</th>
                  <th>Mesa</th>
                  <th>Estufa</th>
                  <th>Temperatura</th>
                  <th>Umidade</th>
                  <th>Solo</th>
                  <th>Luminosidade</th>
                  <th>Ventilação</th>
                  <th>Situação</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in historicoPagina" :key="item.id">
                  <td class="sem-quebra">{{ formatarDataHora(item.data_registro) }}</td>
                  <td class="font-destaque">{{ obterIdentificacaoMesa(item.mesa_id) }}</td>
                  <td>{{ obterNomeEstufaPorMesa(item.mesa_id) }}</td>
                  <td class="sem-quebra">{{ parseNumero(item.temperatura).toFixed(1) }} °C</td>
                  <td class="sem-quebra">{{ parseNumero(item.umidade).toFixed(1) }} %</td>
                  <td class="sem-quebra">{{ item.umidade_solo !== null ? `${parseNumero(item.umidade_solo).toFixed(1)} %` : '-' }}</td>
                  <td class="sem-quebra">{{ parseNumero(item.luminosidade).toFixed(0) }} lux</td>
                  <td class="sem-quebra">{{ parseNumero(item.ventilacao).toFixed(0) }} %</td>
                  <td>
                    <span :class="['badge', CLASSES_BADGE[item.avaliacao?.status] || 'badge-neutro']" :title="parametrosForaDaFaixa(item)">
                      {{ rotuloStatus(item) }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
            <EstadoVazio v-else compacto icone="history" texto="Nenhuma leitura com esses filtros." />

            <div v-if="totalPaginas > 1" class="paginacao">
              <span>Página {{ pagina }} de {{ totalPaginas }} ({{ historicoFiltrado.length }} leituras)</span>
              <div>
                <button type="button" class="btn-outline" :disabled="pagina === 1" @click="pagina--">Anterior</button>
                <button type="button" class="btn-outline" :disabled="pagina === totalPaginas" @click="pagina++">Próxima</button>
              </div>
            </div>
          </div>
        </section>
      </template>
    </div>
  </PageLayout>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import BotaoExportarCsv from '@/components/BotaoExportarCsv.vue'
import ErroCarregamento from '@/components/ErroCarregamento.vue'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import PageLayout from '@/components/PageLayout.vue'
import CartaoMesaSensor from '@/components/sensores/CartaoMesaSensor.vue'
import GraficoTendencia from '@/components/sensores/GraficoTendencia.vue'
import climaService from '@/services/climaService'
import { csv } from '@/services/exportarCsv'
import estruturaService from '@/services/estruturaService'
import { formatarDataHora, mensagemDeErro, parseNumero, rotuloPorId } from '@/services/apiHelpers'
import { tempoRelativo } from '@/services/sensores'
import { useToastStore } from '@/stores/toast'

const toastStore = useToastStore()

const PARAMETROS = {
  temperatura: { nome: 'Temperatura', unidade: '°C' },
  umidade: { nome: 'Umidade do ar', unidade: '%' },
  umidade_solo: { nome: 'Umidade do solo', unidade: '%' },
}
const PERIODOS = { dia: { nome: '24 h', horas: 24 }, semana: { nome: '7 dias', horas: 168 } }
const CORES = ['#3a5a40', '#bc6c25', '#0288d1', '#8e6c8a', '#7a8b2f', '#c0392b', '#16808a', '#a0522d', '#5d6d7e']
const CLASSES_BADGE = { normal: 'badge-good', atencao: 'badge-low', critico: 'badge-out' }
const POR_PAGINA = 25

const leiturasClima = ref([])
const mesas = ref([])
const estufas = ref([])

const carregando = ref(false)
const erroCarregamento = ref('')
const filtroEstufaId = ref('')
const parametro = ref('temperatura')
const periodo = ref('dia')
const mesaTendencia = ref('')
const filtrosHistorico = reactive({ mesa: '', situacao: '' })
const pagina = ref(1)

async function carregarDados() {
  carregando.value = true
  erroCarregamento.value = ''
  try {
    [leiturasClima.value, mesas.value, estufas.value] = await Promise.all([
      climaService.listarLeituras(),
      estruturaService.listarMesas(),
      estruturaService.listarEstufas(),
    ])
  } catch (err) {
    erroCarregamento.value = mensagemDeErro(err, 'Erro ao carregar os dados climáticos dos sensores.')
    toastStore.error(erroCarregamento.value)
  } finally {
    carregando.value = false
  }
}

const obterIdentificacaoMesa = (mesaId) => rotuloPorId(mesas.value, mesaId, 'identificacao', 'Mesa')

function obterNomeEstufaPorMesa(mesaId) {
  const m = mesas.value.find((item) => item.id === mesaId)
  if (!m) return '-'
  if (m.estufa_nome) return m.estufa_nome
  if (m.estufa) {
    const est = estufas.value.find((e) => e.id === m.estufa)
    return est ? est.nome_setor : `Estufa #${m.estufa}`
  }
  return 'Sem Estufa'
}

const formatarNumero = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const instante = (leitura) => new Date(leitura.data_registro).getTime()

const mesasDoFiltro = computed(() => (filtroEstufaId.value
  ? mesas.value.filter((m) => Number(m.estufa) === Number(filtroEstufaId.value))
  : mesas.value))

const leiturasFiltradas = computed(() => {
  if (!filtroEstufaId.value) return leiturasClima.value
  const ids = new Set(mesasDoFiltro.value.map((m) => m.id))
  return leiturasClima.value.filter((leitura) => ids.has(leitura.mesa_id))
})

const ultimasPorMesa = computed(() => {
  const vistas = new Set()
  return leiturasFiltradas.value.filter((leitura) => {
    if (vistas.has(leitura.mesa_id)) return false
    vistas.add(leitura.mesa_id)
    return true
  })
})

const referencia = computed(() => (leiturasFiltradas.value.length ? instante(leiturasFiltradas.value[0]) : Date.now()))

const historicoPorMesa = computed(() => {
  const inicio = referencia.value - 24 * 3600e3
  const mapa = new Map()
  leiturasFiltradas.value.forEach((l) => {
    if (instante(l) < inicio) return
    if (!mapa.has(l.mesa_id)) mapa.set(l.mesa_id, [])
    mapa.get(l.mesa_id).unshift(l)
  })
  return mapa
})

const porEstufa = computed(() => {
  const grupos = new Map()
  const ordenadas = [...ultimasPorMesa.value].sort((a, b) =>
    obterIdentificacaoMesa(a.mesa_id).localeCompare(obterIdentificacaoMesa(b.mesa_id), 'pt-BR', { numeric: true }))
  ordenadas.forEach((l) => {
    const estufa = obterNomeEstufaPorMesa(l.mesa_id)
    if (!grupos.has(estufa)) grupos.set(estufa, [])
    grupos.get(estufa).push(l)
  })
  return [...grupos.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
    .map(([estufa, leituras]) => ({ estufa, leituras }))
})

const contagem = computed(() => {
  const total = { normal: 0, atencao: 0, critico: 0 }
  ultimasPorMesa.value.forEach((l) => { total[l.avaliacao?.status || 'normal'] += 1 })
  return total
})

const mesasDaTendencia = computed(() => (mesaTendencia.value
  ? ultimasPorMesa.value.filter((l) => String(l.mesa_id) === mesaTendencia.value)
  : ultimasPorMesa.value))

const seriesTendencia = computed(() => {
  const inicio = referencia.value - PERIODOS[periodo.value].horas * 3600e3
  const indice = new Map(ultimasPorMesa.value.map((l, i) => [l.mesa_id, i]))
  return mesasDaTendencia.value.map((ultima) => ({
    label: obterIdentificacaoMesa(ultima.mesa_id),
    cor: CORES[indice.get(ultima.mesa_id) % CORES.length],
    pontos: leiturasFiltradas.value
      .filter((l) => l.mesa_id === ultima.mesa_id && instante(l) >= inicio && l[parametro.value] !== null)
      .map((l) => ({ x: instante(l), y: parseNumero(l[parametro.value]) }))
      .reverse(),
  }))
})

const faixaTendencia = computed(() => {
  const faixas = mesasDaTendencia.value.map((l) => l.avaliacao?.faixa?.[parametro.value]).filter(Boolean)
  if (!faixas.length) return null
  const [primeira] = faixas
  return faixas.every((f) => f.minima === primeira.minima && f.maxima === primeira.maxima) ? primeira : null
})

const historicoFiltrado = computed(() => leiturasFiltradas.value.filter((l) =>
  (!filtrosHistorico.mesa || String(l.mesa_id) === filtrosHistorico.mesa)
  && (!filtrosHistorico.situacao || l.avaliacao?.status === filtrosHistorico.situacao)))

const totalPaginas = computed(() => Math.max(Math.ceil(historicoFiltrado.value.length / POR_PAGINA), 1))

const historicoPagina = computed(() => {
  const inicio = (pagina.value - 1) * POR_PAGINA
  return historicoFiltrado.value.slice(inicio, inicio + POR_PAGINA)
})

watch([filtroEstufaId, () => filtrosHistorico.mesa, () => filtrosHistorico.situacao], () => { pagina.value = 1 })
watch(filtroEstufaId, () => {
  mesaTendencia.value = ''
  filtrosHistorico.mesa = ''
})

function media(valores) {
  const validos = valores.filter((v) => v !== null && v !== undefined && v !== '').map(parseNumero)
  return validos.length ? csv.numero(validos.reduce((a, b) => a + b, 0) / validos.length, 1) : ''
}

function resumoPorDia() {
  const grupos = new Map()
  leiturasFiltradas.value.forEach((l) => {
    const chave = `${csv.data(l.data_registro)}|${l.mesa_id}`
    if (!grupos.has(chave)) grupos.set(chave, { dia: csv.data(l.data_registro), mesaId: l.mesa_id, leituras: [] })
    grupos.get(chave).leituras.push(l)
  })
  return [...grupos.values()].map((g) => {
    const temperaturas = g.leituras.map((l) => parseNumero(l.temperatura))
    return {
      dia: g.dia,
      mesa: obterIdentificacaoMesa(g.mesaId),
      estufa: obterNomeEstufaPorMesa(g.mesaId),
      leituras: g.leituras.length,
      temperatura: media(g.leituras.map((l) => l.temperatura)),
      minima: csv.numero(Math.min(...temperaturas), 1),
      maxima: csv.numero(Math.max(...temperaturas), 1),
      umidade: media(g.leituras.map((l) => l.umidade)),
      umidadeSolo: media(g.leituras.map((l) => l.umidade_solo)),
      luminosidade: media(g.leituras.map((l) => l.luminosidade)),
      foraDaFaixa: g.leituras.filter((l) => l.avaliacao?.status && l.avaliacao.status !== 'normal').length,
    }
  })
}

function secoesDoCsv() {
  return [
    {
      titulo: 'Leitura mais recente de cada mesa',
      colunas: [
        { titulo: 'Mesa', valor: (l) => obterIdentificacaoMesa(l.mesa_id) },
        { titulo: 'Estufa', valor: (l) => obterNomeEstufaPorMesa(l.mesa_id) },
        { titulo: 'Data e hora', valor: (l) => csv.dataHora(l.data_registro) },
        { titulo: 'Temperatura (°C)', valor: (l) => csv.numero(l.temperatura, 1) },
        { titulo: 'Umidade do ar (%)', valor: (l) => csv.numero(l.umidade, 1) },
        { titulo: 'Umidade do solo (%)', valor: (l) => csv.numero(l.umidade_solo, 1) },
        { titulo: 'Luminosidade (lux)', valor: (l) => csv.numero(l.luminosidade, 0) },
        { titulo: 'Ventilação', valor: (l) => csv.numero(l.ventilacao, 1) },
        { titulo: 'CO2 (ppm)', valor: (l) => csv.numero(l.co2, 0) },
        { titulo: 'pH', valor: (l) => csv.numero(l.ph, 2) },
        { titulo: 'Situação', valor: (l) => rotuloStatus(l) },
        { titulo: 'Simulado', valor: (l) => csv.simNao(l.simulado) },
      ],
      itens: ultimasPorMesa.value,
    },
    {
      titulo: 'Resumo por dia e mesa',
      colunas: [
        { titulo: 'Dia', valor: (r) => r.dia },
        { titulo: 'Mesa', valor: (r) => r.mesa },
        { titulo: 'Estufa', valor: (r) => r.estufa },
        { titulo: 'Leituras', valor: (r) => r.leituras },
        { titulo: 'Temperatura média (°C)', valor: (r) => r.temperatura },
        { titulo: 'Temperatura mínima (°C)', valor: (r) => r.minima },
        { titulo: 'Temperatura máxima (°C)', valor: (r) => r.maxima },
        { titulo: 'Umidade do ar média (%)', valor: (r) => r.umidade },
        { titulo: 'Umidade do solo média (%)', valor: (r) => r.umidadeSolo },
        { titulo: 'Luminosidade média (lux)', valor: (r) => r.luminosidade },
        { titulo: 'Leituras fora da faixa', valor: (r) => r.foraDaFaixa },
      ],
      itens: resumoPorDia(),
    },
  ]
}

const ROTULOS_STATUS = { normal: 'Normal', atencao: 'Atenção', critico: 'Crítico' }
const NOMES_PARAMETRO = { temperatura: 'temperatura', umidade: 'umidade do ar', umidade_solo: 'umidade do solo' }

function rotuloStatus(leitura) {
  return ROTULOS_STATUS[leitura.avaliacao?.status] || '-'
}

function parametrosForaDaFaixa(leitura) {
  const parametros = leitura.avaliacao?.parametros || []
  return parametros.length ? `Fora da faixa: ${parametros.map((p) => NOMES_PARAMETRO[p] || p).join(', ')}` : ''
}

onMounted(() => {
  carregarDados()
})
</script>

<style scoped>
.sensores {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.btn-com-icone {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
}

.visao-geral {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 1rem;
  padding: 1rem 1.25rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.bloco {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.bloco small,
.rotulo,
.nota {
  color: var(--color-text-muted);
  font-size: 0.82rem;
}

.rotulo {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-weight: 600;
}

.rotulo .material-symbols-outlined,
h3 .material-symbols-outlined {
  font-size: 1.1rem;
}

.numero {
  font-size: 1.5rem;
  color: var(--primary-dark, var(--primary-green));
}

.numero small {
  font-size: 0.9rem;
  font-weight: 400;
  color: var(--color-text-muted);
}

.contagem {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.contador {
  display: inline-flex;
  align-items: baseline;
  gap: 0.3rem;
  padding: 0.25rem 0.6rem;
  border-radius: 10px;
  font-size: 0.82rem;
  font-weight: 600;
}

.contador strong {
  font-size: 1.3rem;
}

.contador.normal { background: var(--color-success-bg); color: var(--color-success); }
.contador.atencao { background: var(--color-warning-bg); color: var(--color-warning); }
.contador.critico { background: var(--color-danger-bg); color: var(--color-danger); }

.select-filtro {
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background-color: var(--color-surface);
  font-size: 0.875rem;
}

h3 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0 0 0.75rem;
}

.grade-mesas {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: 1rem;
}

.painel {
  padding: 1rem 1.25rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.painel-topo,
.toolbar-historico {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.painel-topo h3,
.toolbar-historico h3 {
  margin: 0;
}

.controles,
.filtros {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.seletor {
  display: inline-flex;
  padding: 3px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.06);
}

.seletor button {
  padding: 0.4rem 0.8rem;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--color-text-muted);
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
}

.seletor button.ativo {
  background: var(--color-surface);
  color: var(--primary-green);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
  cursor: default;
}

.nota {
  display: block;
  margin-top: 0.5rem;
}

.sem-quebra {
  white-space: nowrap;
}

.paginacao {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--color-border);
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.paginacao div {
  display: flex;
  gap: 0.5rem;
}

.paginacao button {
  padding: 0.35rem 0.8rem;
}
</style>
