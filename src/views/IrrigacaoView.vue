<template>
  <PageLayout title="Irrigação" subtitle="Válvulas de cada mesa, umidade do solo e quem está no comando: a equipe ou a IA">
    <template #header-actions>
      <BotaoExportarCsv nome="irrigacao" :secoes="secoesDoCsv" :disabled="!status" />
      <button class="btn-outline btn-com-icone" :disabled="carregando" @click="carregarTudo">
        <span class="material-symbols-outlined" :class="{ 'anim-spin': carregando }">refresh</span>Atualizar
      </button>
    </template>

    <div class="irrigacao">
      <AvisoLocalizacao motivo="a previsão de chuva que a irrigação inteligente usa para economizar água" />

      <EstadoCarregamento v-if="carregando && !status" mensagem="Carregando as válvulas..." />
      <ErroCarregamento v-else-if="erro && !status" :mensagem="erro" @tentar-novamente="carregarTudo" />

      <template v-else-if="status">
        <section class="comando">
          <div class="bloco modo">
            <span class="rotulo">Quem controla as válvulas</span>
            <div class="seletor-modo" role="group" aria-label="Modo de irrigação">
              <button v-for="m in MODOS" :key="m.valor" type="button" :class="{ ativo: status.modo === m.valor }"
                      :disabled="trocandoModo || !status.pode_alterar_modo || status.modo === m.valor"
                      :title="status.pode_alterar_modo ? '' : 'Só gerentes e administradores trocam o modo'"
                      @click="trocarModo(m.valor)">
                <span class="material-symbols-outlined">{{ m.icone }}</span>{{ m.nome }}
              </button>
            </div>
            <small>{{ modoAutomatico ? 'A IA abre e fecha sozinha; os botões das válvulas ficam travados.'
              : 'A equipe abre e fecha pelos botões; a IA só sugere.' }}</small>
          </div>

          <div class="bloco">
            <span class="rotulo">Válvulas abertas</span>
            <strong class="numero">{{ status.resumo.abertas }} <small>de {{ status.resumo.total }}</small></strong>
            <small>Consumo hoje: {{ formatarQuantidade(status.resumo.consumo_hoje_l) }} L</small>
          </div>

          <div class="bloco" :class="{ apagado: !previsao?.disponivel }">
            <span class="rotulo"><span class="material-symbols-outlined">{{ previsao?.disponivel ? 'rainy' : 'cloud_off' }}</span>
              Chuva prevista ({{ previsao?.horas || 6 }} h)</span>
            <strong class="numero">{{ previsao?.disponivel ? formatarMm(previsao.chuva_mm) : '—' }}</strong>
            <small>{{ previsao?.disponivel ? `${previsao.probabilidade_max ?? 0}% de chance · ${previsao.cidade}` : 'Indisponível: a IA considera 0 mm' }}</small>
          </div>

          <div v-if="FEATURES.irrigacaoIA" class="bloco acoes">
            <button class="btn-outline btn-com-icone" :disabled="avaliando || !status.pode_alterar_modo"
                    :title="status.pode_alterar_modo ? 'Roda a árvore de decisão agora para todas as mesas' : 'Só gerentes e administradores'"
                    @click="avaliarAgora">
              <span class="material-symbols-outlined" :class="{ 'anim-spin': avaliando }">psychology</span>
              {{ modoAutomatico ? 'Avaliar e acionar agora' : 'Pedir sugestão da IA' }}
            </button>
          </div>
        </section>

        <section v-for="grupo in porEstufa" :key="grupo.estufa" class="estufa">
          <h3><span class="material-symbols-outlined">warehouse</span>{{ grupo.estufa }}</h3>
          <div class="grade-valvulas">
            <article v-for="v in grupo.valvulas" :key="v.mesa_id" :class="['valvula', { aberta: v.aberta }]">
              <header>
                <div>
                  <h4>Mesa {{ v.mesa }}</h4>
                  <small>{{ v.valvula_id }} · {{ v.culturas.length ? v.culturas.join(', ') : 'sem cultivo' }}</small>
                </div>
                <span :class="['estado', { aberta: v.aberta }]">
                  <span class="material-symbols-outlined">{{ v.aberta ? 'water_drop' : 'block' }}</span>
                  {{ v.aberta ? 'Aberta' : 'Fechada' }}
                </span>
              </header>

              <p class="desde">
                {{ v.aberta ? `Irrigando há ${duracao(v.minutos_no_estado)} · ${formatarQuantidade(v.fluxo_l_min)} L/min`
                  : v.desde ? `Fechada há ${duracao(v.minutos_no_estado)}` : 'Nunca acionada' }}
                <small v-if="v.ultimo_comando_por">· último comando: {{ ORIGENS[v.ultimo_comando_por].nome }}</small>
              </p>

              <div class="solo" :title="v.leitura_em ? `Lida em ${formatarDataHora(v.leitura_em)}` : 'Sem sensor de solo'">
                <div class="solo-topo">
                  <span>Umidade do solo</span>
                  <strong>{{ v.umidade_solo !== null ? `${formatarPct(v.umidade_solo)}%` : '—' }}</strong>
                </div>
                <div class="barra">
                  <span class="faixa" :style="{ left: `${v.faixa_solo.minima}%`, width: `${v.faixa_solo.maxima - v.faixa_solo.minima}%` }"></span>
                  <span :class="['nivel', classeSolo(v)]" :style="{ width: `${Math.min(v.umidade_solo || 0, 100)}%` }"></span>
                </div>
                <small class="faixa-texto">
                  Faixa ideal {{ v.faixa_solo.cultura ? `(${v.faixa_solo.cultura})` : 'padrão, sem cultivo' }}:
                  {{ formatarPct(v.faixa_solo.minima) }} a {{ formatarPct(v.faixa_solo.maxima) }}%
                </small>
              </div>

              <p v-if="v.ultima_decisao" :class="['sugestao', { pede: pedeMudanca(v) }]" :title="v.ultima_decisao.justificativa">
                <span class="material-symbols-outlined">smart_toy</span>
                <span>{{ textoSugestao(v) }}</span>
              </p>

              <footer>
                <span class="consumo">Hoje: {{ formatarQuantidade(v.consumo_hoje_l) }} L</span>
                <button v-if="status.pode_acionar" type="button" :disabled="acionando === v.mesa_id"
                        :class="v.aberta ? 'btn-outline btn-com-icone' : 'btn-primary btn-com-icone'" @click="acionar(v)">
                  <span v-if="acionando === v.mesa_id" class="spinner-sm"></span>
                  <span v-else class="material-symbols-outlined">{{ v.aberta ? 'format_color_reset' : 'water_drop' }}</span>
                  {{ v.aberta ? 'Fechar válvula' : 'Abrir válvula' }}
                </button>
                <span v-else class="travado"><span class="material-symbols-outlined">lock</span>Controlada pela IA</span>
              </footer>
            </article>
          </div>
        </section>

        <EstadoVazio v-if="!status.valvulas.length" icone="water_drop" texto="Nenhuma mesa com válvula de irrigação." />
        <p v-if="status.mesas_sem_valvula.length" class="sem-valvula">
          <span class="material-symbols-outlined">info</span>
          Sem válvula (solução circulando nos perfis NFT): {{ status.mesas_sem_valvula.map((m) => m.mesa).join(', ') }}.
        </p>

        <section class="historico">
          <div class="toolbar-historico">
            <nav class="tabs-nav" aria-label="Histórico da irrigação">
              <button type="button" :class="['tab-btn', { active: aba === 'acionamentos' }]" @click="aba = 'acionamentos'">
                <span class="material-symbols-outlined">history</span>Acionamentos
              </button>
              <button v-if="FEATURES.irrigacaoIA" type="button" :class="['tab-btn', { active: aba === 'decisoes' }]"
                      @click="aba = 'decisoes'">
                <span class="material-symbols-outlined">psychology</span>Decisões da IA
              </button>
            </nav>
            <div class="filtros">
              <select v-model="filtros.mesa" class="select-filtro" aria-label="Filtrar por mesa">
                <option value="">Todas as mesas</option>
                <option v-for="v in status.valvulas" :key="v.mesa_id" :value="String(v.mesa_id)">Mesa {{ v.mesa }}</option>
              </select>
              <select v-if="aba === 'acionamentos'" v-model="filtros.origem" class="select-filtro" aria-label="Filtrar por origem">
                <option value="">Qualquer origem</option>
                <option v-for="(o, chave) in ORIGENS" :key="chave" :value="chave">{{ o.nome }}</option>
              </select>
              <label v-else class="alternar"><input v-model="filtros.soMudancas" type="checkbox" /> Só aberturas e fechamentos</label>
            </div>
          </div>

          <div v-if="aba === 'acionamentos'" class="tabela-card">
            <table v-if="acionamentos.length" class="tabela-padrao">
              <thead><tr><th>Quando</th><th>Mesa</th><th>Comando</th><th>Origem</th><th>Consumo do ciclo</th><th>Detalhe</th></tr></thead>
              <tbody>
                <tr v-for="r in acionamentos" :key="r.id">
                  <td class="sem-quebra">{{ formatarDataHora(r.data_registro, { ano: false }) }}</td>
                  <td>{{ r.mesa }}</td>
                  <td><span :class="['badge', r.status_atual === 'ativa' ? 'badge-good' : 'badge-neutro']">{{ r.status_atual === 'ativa' ? 'Abriu' : 'Fechou' }}</span></td>
                  <td><span class="origem"><span class="material-symbols-outlined">{{ ORIGENS[r.origem].icone }}</span>{{ ORIGENS[r.origem].nome }}</span></td>
                  <td>{{ r.status_atual === 'inativa' && parseNumero(r.consumo_ciclo_l) ? `${formatarQuantidade(r.consumo_ciclo_l)} L` : '—' }}</td>
                  <td class="col-detalhe">{{ limparObservacao(r.observacoes) }}</td>
                </tr>
              </tbody>
            </table>
            <EstadoVazio v-else compacto icone="history" texto="Nenhum acionamento com esses filtros." />
          </div>

          <div v-else class="tabela-card">
            <table v-if="decisoes.length" class="tabela-padrao">
              <thead><tr><th>Quando</th><th>Mesa</th><th>Decisão</th><th>Confiança</th><th>Justificativa</th></tr></thead>
              <tbody>
                <tr v-for="d in decisoes" :key="d.id">
                  <td class="sem-quebra">{{ formatarDataHora(d.horario, { ano: false }) }}</td>
                  <td>{{ d.mesa }}</td>
                  <td class="sem-quebra">
                    <span :class="['badge', ['abrir', 'manter_aberta'].includes(d.acao) ? 'badge-good' : 'badge-neutro']">{{ d.acao_nome }}</span>
                    <small class="execucao">{{ d.executada ? 'executada' : ['abrir', 'fechar'].includes(d.acao) ? 'sugestão' : '' }}</small>
                  </td>
                  <td class="sem-quebra">{{ Math.round(d.confianca * 100) }}%</td>
                  <td class="col-justificativa">{{ d.justificativa }}</td>
                </tr>
              </tbody>
            </table>
            <EstadoVazio v-else compacto icone="psychology" texto="A IA ainda não tomou decisões com esses filtros." />
          </div>
        </section>
      </template>
    </div>
  </PageLayout>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import AvisoLocalizacao from '@/components/AvisoLocalizacao.vue'
import BotaoExportarCsv from '@/components/BotaoExportarCsv.vue'
import ErroCarregamento from '@/components/ErroCarregamento.vue'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import PageLayout from '@/components/PageLayout.vue'
import irrigacaoService from '@/services/irrigacaoService'
import { csv } from '@/services/exportarCsv'
import { formatarDataHora, formatarQuantidade, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { FEATURES } from '@/config/features'
import { useToastStore } from '@/stores/toast'

const toastStore = useToastStore()

const MODOS = [
  { valor: 'MANUAL', nome: 'Manual', icone: 'back_hand' },
  { valor: 'AUTOMATICO_IA', nome: 'Automático (IA)', icone: 'smart_toy' },
]
const ORIGENS = {
  IA: { nome: 'IA', icone: 'smart_toy' },
  MANUAL: { nome: 'Manual (site)', icone: 'back_hand' },
  DISPOSITIVO: { nome: 'Dispositivo', icone: 'memory' },
}
const ATUALIZAR_A_CADA_MS = 30000

const status = ref(null)
const acionamentos = ref([])
const decisoes = ref([])
const carregando = ref(false)
const erro = ref('')
const trocandoModo = ref(false)
const avaliando = ref(false)
const acionando = ref(null)
const aba = ref('acionamentos')
const filtros = reactive({ mesa: '', origem: '', soMudancas: true })

const modoAutomatico = computed(() => status.value?.modo === 'AUTOMATICO_IA')
const previsao = computed(() => status.value?.previsao_chuva)

const porEstufa = computed(() => {
  const grupos = new Map()
  for (const v of status.value?.valvulas || []) {
    if (!grupos.has(v.estufa)) grupos.set(v.estufa, { estufa: v.estufa, valvulas: [] })
    grupos.get(v.estufa).valvulas.push(v)
  }
  return [...grupos.values()]
})

function duracao(minutos) {
  if (minutos === null || minutos === undefined) return '—'
  if (minutos < 60) return `${minutos} min`
  const horas = Math.round(minutos / 60)
  return horas < 48 ? `${horas} h` : `${Math.round(horas / 24)} dias`
}

const formatarMm = (valor) => `${formatarQuantidade(valor)} mm`
const formatarPct = (valor) => parseNumero(valor).toLocaleString('pt-BR', { maximumFractionDigits: 1 })

const pedeMudanca = (v) => ['abrir', 'fechar'].includes(v.ultima_decisao?.acao) && !v.ultima_decisao.executada
  && v.aberta === (v.ultima_decisao.acao === 'fechar')

function textoSugestao(v) {
  const d = v.ultima_decisao
  const quando = formatarDataHora(d.horario, { ano: false })
  if (pedeMudanca(v)) return `IA sugere ${d.acao === 'abrir' ? 'abrir' : 'fechar'} (${quando})`
  return `IA: ${d.irrigar ? 'irrigar' : 'não irrigar'} na última avaliação (${quando})`
}

function classeSolo(v) {
  if (v.umidade_solo === null) return 'sem-dado'
  if (v.umidade_solo < v.faixa_solo.minima) return 'seco'
  return v.umidade_solo > v.faixa_solo.maxima ? 'encharcado' : 'ok'
}

const limparObservacao = (texto) => (texto || '—').replace(/\[(SIMULADO|IA|MANUAL)\]\s*/g, '')

function secoesDoCsv() {
  const valvulas = {
    titulo: `Válvulas agora (modo ${status.value.modo_nome})`,
    colunas: [
      { titulo: 'Estufa', valor: (v) => v.estufa },
      { titulo: 'Mesa', valor: (v) => v.mesa },
      { titulo: 'Válvula', valor: (v) => v.valvula_id },
      { titulo: 'Situação', valor: (v) => (v.aberta ? 'Aberta' : 'Fechada') },
      { titulo: 'Desde', valor: (v) => csv.dataHora(v.desde) },
      { titulo: 'Último comando por', valor: (v) => v.ultimo_comando_por },
      { titulo: 'Umidade do solo (%)', valor: (v) => csv.numero(v.umidade_solo, 1) },
      { titulo: 'Faixa da cultura (%)', valor: (v) => csv.faixa(v.faixa_solo?.minima, v.faixa_solo?.maxima) },
      { titulo: 'Culturas', valor: (v) => v.culturas.join(', ') },
      { titulo: 'Consumo hoje (L)', valor: (v) => csv.numero(v.consumo_hoje_l, 1) },
      { titulo: 'Última decisão da IA', valor: (v) => v.ultima_decisao?.acao_nome },
      { titulo: 'Justificativa da IA', valor: (v) => v.ultima_decisao?.justificativa },
    ],
    itens: status.value.valvulas,
  }
  const historico = aba.value === 'acionamentos'
    ? {
      titulo: 'Acionamentos',
      colunas: [
        { titulo: 'Data e hora', valor: (a) => csv.dataHora(a.data_registro) },
        { titulo: 'Mesa', valor: (a) => a.mesa },
        { titulo: 'Válvula', valor: (a) => a.valvula_id },
        { titulo: 'Situação', valor: (a) => (a.status_atual ? 'Aberta' : 'Fechada') },
        { titulo: 'Origem', valor: (a) => ORIGENS[a.origem]?.nome || a.origem },
        { titulo: 'Fluxo (L/min)', valor: (a) => csv.numero(a.fluxo_l_min, 1) },
        { titulo: 'Consumo do ciclo (L)', valor: (a) => csv.numero(a.consumo_ciclo_l, 1) },
        { titulo: 'Observação', valor: (a) => limparObservacao(a.observacoes).replace(/^—$/, '') },
        { titulo: 'Simulado', valor: (a) => csv.simNao(a.simulado) },
      ],
      itens: acionamentos.value,
    }
    : {
      titulo: 'Decisões da IA',
      colunas: [
        { titulo: 'Data e hora', valor: (d) => csv.dataHora(d.horario) },
        { titulo: 'Mesa', valor: (d) => d.mesa },
        { titulo: 'Ação', valor: (d) => d.acao_nome },
        { titulo: 'Confiança (%)', valor: (d) => csv.percentual(d.confianca) },
        { titulo: 'Justificativa', valor: (d) => d.justificativa },
        { titulo: 'Executada', valor: (d) => csv.simNao(d.executada) },
        { titulo: 'Simulado', valor: (d) => csv.simNao(d.simulado) },
      ],
      itens: decisoes.value,
    }
  return [valvulas, historico]
}

async function carregarHistorico() {
  const mesa = filtros.mesa || undefined
  try {
    if (aba.value === 'acionamentos') {
      acionamentos.value = await irrigacaoService.listarAcionamentos({ mesa, origem: filtros.origem || undefined, limite: 50 })
    } else {
      decisoes.value = await irrigacaoService.listarDecisoes({ mesa, limite: 50, so_mudancas: filtros.soMudancas ? 1 : undefined })
    }
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível carregar o histórico da irrigação.'))
  }
}

async function carregarStatus() {
  status.value = await irrigacaoService.obterStatus()
}

async function carregarTudo() {
  carregando.value = true
  erro.value = ''
  try {
    await Promise.all([carregarStatus(), carregarHistorico()])
  } catch (err) {
    erro.value = mensagemDeErro(err, 'Não foi possível carregar a irrigação.')
  } finally {
    carregando.value = false
  }
}

watch([aba, filtros], carregarHistorico)

async function trocarModo(modo) {
  trocandoModo.value = true
  try {
    const resposta = await irrigacaoService.alterarModo(modo)
    toastStore.success(`Modo de irrigação: ${resposta.modo_nome}`)
    await carregarStatus()
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível trocar o modo de irrigação.'))
  } finally {
    trocandoModo.value = false
  }
}

async function acionar(v) {
  acionando.value = v.mesa_id
  try {
    await irrigacaoService.acionar({ mesa: v.mesa_id, abrir: !v.aberta })
    toastStore.success(`Válvula da mesa ${v.mesa} ${v.aberta ? 'fechada' : 'aberta'}.`)
    await Promise.all([carregarStatus(), carregarHistorico()])
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível acionar a válvula.'))
  } finally {
    acionando.value = null
  }
}

async function avaliarAgora() {
  avaliando.value = true
  try {
    const resultado = await irrigacaoService.avaliar()
    const mudancas = resultado.filter((d) => d.acao === 'abrir' || d.acao === 'fechar')
    if (!resultado.length) toastStore.warning('Nenhuma mesa tem leitura de umidade do solo para avaliar.')
    else if (!mudancas.length) toastStore.info(`A IA avaliou ${resultado.length} mesa(s): nenhuma válvula precisa mudar.`)
    else {
      toastStore.success(`A IA ${modoAutomatico.value ? 'acionou' : 'sugere'}: `
        + mudancas.map((d) => `${d.acao_nome.toLowerCase()} na mesa ${d.mesa}`).join(', '))
    }
    await Promise.all([carregarStatus(), carregarHistorico()])
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível avaliar a irrigação agora.'))
  } finally {
    avaliando.value = false
  }
}

let relogio = null
onMounted(() => {
  carregarTudo()
  relogio = setInterval(() => { if (!acionando.value) carregarStatus().catch(() => {}) }, ATUALIZAR_A_CADA_MS)
})
onUnmounted(() => clearInterval(relogio))
</script>

<style scoped>
.irrigacao {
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

.comando {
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

.bloco.modo {
  grid-column: span 2;
}

.bloco small,
.rotulo {
  color: var(--color-text-muted);
  font-size: 0.82rem;
}

.rotulo {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-weight: 600;
}

.rotulo .material-symbols-outlined {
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

.apagado .numero {
  color: var(--color-text-muted);
}

.bloco.acoes {
  justify-content: center;
}

.seletor-modo {
  display: inline-flex;
  width: fit-content;
  max-width: 100%;
  padding: 3px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.06);
}

.seletor-modo button {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.9rem;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--color-text-muted);
  font-weight: 600;
  cursor: pointer;
}

.seletor-modo button.ativo {
  background: var(--color-surface);
  color: var(--primary-green);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
  cursor: default;
}

.seletor-modo button:disabled:not(.ativo) {
  cursor: not-allowed;
  opacity: 0.6;
}

.estufa h3 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0 0 0.75rem;
}

.grade-valvulas {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: 1rem;
}

.valvula {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-left: 4px solid var(--color-border);
  border-radius: 12px;
}

.valvula.aberta {
  border-left-color: #0288d1;
}

.valvula header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
}

.valvula h4 {
  margin: 0;
}

.valvula header small,
.desde small,
.consumo {
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

.estado {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.6rem;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.06);
  color: var(--color-text-muted);
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
}

.estado .material-symbols-outlined {
  font-size: 1rem;
}

.estado.aberta {
  background: rgba(2, 136, 209, 0.12);
  color: #0277bd;
}

.desde {
  margin: 0;
  font-size: 0.9rem;
}

.solo-topo {
  display: flex;
  justify-content: space-between;
  font-size: 0.85rem;
  margin-bottom: 0.3rem;
}

.barra {
  position: relative;
  height: 10px;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.06);
  overflow: hidden;
}

.barra .faixa {
  position: absolute;
  z-index: 1;
  top: 0;
  bottom: 0;
  border-left: 2px solid var(--color-text);
  border-right: 2px solid var(--color-text);
  background: rgba(255, 255, 255, 0.25);
}

.barra .nivel {
  position: relative;
  display: block;
  height: 100%;
  border-radius: 5px;
}

.barra .ok { background: var(--primary-green); }
.barra .seco { background: var(--color-warning); }
.barra .encharcado { background: #0288d1; }
.barra .sem-dado { background: transparent; }

.faixa-texto {
  display: block;
  margin-top: 0.3rem;
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.sugestao {
  display: flex;
  gap: 0.4rem;
  align-items: flex-start;
  margin: 0;
  font-size: 0.82rem;
  color: var(--color-text-muted);
}

.sugestao .material-symbols-outlined {
  font-size: 1.05rem;
}

.sugestao.pede {
  padding: 0.4rem 0.6rem;
  border-radius: 8px;
  background: var(--color-warning-bg);
  color: var(--color-warning);
  font-weight: 600;
}

.valvula footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-top: auto;
}

.valvula footer button {
  padding: 0.45rem 0.9rem;
  font-size: 0.88rem;
}

.travado {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.82rem;
  color: var(--color-text-muted);
}

.travado .material-symbols-outlined {
  font-size: 1rem;
}

.sem-valvula {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.toolbar-historico {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}

.toolbar-historico .tabs-nav {
  margin: 0;
}

.filtros {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.select-filtro {
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
  font-size: 0.9rem;
}

.alternar {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.9rem;
}

.origem {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  white-space: nowrap;
}

.origem .material-symbols-outlined {
  font-size: 1.05rem;
  color: var(--color-text-muted);
}

.sem-quebra {
  white-space: nowrap;
}

.execucao {
  display: block;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.col-detalhe {
  min-width: 280px;
  font-size: 0.85rem;
  line-height: 1.4;
}

.col-justificativa {
  min-width: 280px;
  font-size: 0.85rem;
}

.anim-spin {
  animation: girar 1s linear infinite;
}

@keyframes girar {
  to { transform: rotate(360deg); }
}

@media (max-width: 640px) {
  .bloco.modo {
    grid-column: auto;
  }
}
</style>
