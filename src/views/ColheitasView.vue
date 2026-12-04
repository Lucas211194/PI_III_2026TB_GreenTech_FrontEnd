<template>
  <PageLayout title="Colheitas" subtitle="Ordens de colheita, colheitas parciais e a perda calculada sobre o esperado">
    <template #header-actions>
      <BotaoExportarCsv :nome="`colheitas-${filtros.status.toLowerCase()}`" :secoes="secoesDoCsv"
                        :disabled="!ordens.length && !prontosSemOrdem.length" />
      <button class="btn-primary" :disabled="!opcoesDeColheita.length" @click="abrirColheita()">
        <span class="material-symbols-outlined">add</span>
        Registrar colheita
      </button>
    </template>

    <div class="colheitas">
      <section class="kpis">
        <div v-for="kpi in kpis" :key="kpi.rotulo" :class="['resumo-card', kpi.classe]">
          <div class="resumo-card-label"><span class="material-symbols-outlined">{{ kpi.icone }}</span>{{ kpi.rotulo }}</div>
          <div class="resumo-card-value">{{ kpi.valor }}</div>
          <div class="kpi-detalhe">{{ kpi.detalhe }}</div>
        </div>
      </section>

      <nav class="tabs-nav" aria-label="Situação das ordens">
        <button v-for="aba in ABAS" :key="aba.status" type="button" :class="['tab-btn', { active: filtros.status === aba.status }]"
                @click="filtros.status = aba.status">
          <span class="material-symbols-outlined">{{ aba.icone }}</span>{{ aba.nome }}
          <span v-if="aba.status === 'PENDENTE' && totalPendentes" class="contador">{{ totalPendentes }}</span>
        </button>
      </nav>

      <div class="filtros-linha">
        <select v-model="filtros.cultura" class="select-filtro" aria-label="Filtrar por cultura">
          <option value="">Todas as culturas</option>
          <option v-for="c in culturas" :key="c.id" :value="String(c.id)">{{ c.nome_cultura }}</option>
        </select>
        <label class="campo-data">Prevista de <input v-model="filtros.inicio" type="date" aria-label="Data prevista a partir de" /></label>
        <label class="campo-data">até <input v-model="filtros.fim" type="date" aria-label="Data prevista até" /></label>
        <select v-model="filtros.ordering" class="select-filtro" aria-label="Ordenar">
          <option value="prevista">Mais antiga primeiro</option>
          <option value="-prevista">Mais recente primeiro</option>
        </select>
      </div>

      <EstadoCarregamento v-if="carregando && !ordens.length" mensagem="Carregando ordens de colheita..." />
      <ErroCarregamento v-else-if="erro" :mensagem="erro" @tentar-novamente="carregar" />
      <EstadoVazio v-else-if="!ordens.length && !(filtros.status === 'PENDENTE' && prontosSemOrdem.length)" icone="agriculture"
                   :titulo="vazio.titulo" :texto="vazio.texto">
        <RouterLink v-if="filtros.status === 'PENDENTE'" to="/producao" class="btn-outline">Ver a produção</RouterLink>
      </EstadoVazio>

      <div v-else-if="filtros.status === 'PENDENTE'" class="ordens-grid">
        <article v-for="l in prontosSemOrdem" :key="`lote-${l.id}`" class="ordem-card" :style="{ '--cor': categoriaDe(l.categoria).cor }">
          <header>
            <div>
              <h4>{{ l.cultura_nome }}</h4>
              <small>{{ l.codigo }} · mesa {{ l.mesa }} · {{ l.estufa_nome }}</small>
            </div>
            <span :class="['badge', prazo({ data_prevista: l.data_prevista_colheita }).classe]">
              {{ prazo({ data_prevista: l.data_prevista_colheita }).texto }}
            </span>
          </header>
          <div class="progresso">
            <div class="linha">
              <span>Esperado {{ formatarQuantidade(l.expectativa_ajustada ?? l.expectativa_producao) }} {{ rotuloUnidade(l.unidade_producao) }}</span>
            </div>
            <small>Nenhuma colheita ainda · prevista para {{ formatarData(l.data_prevista_colheita) }}</small>
          </div>
          <footer>
            <button type="button" class="btn-primary btn-pequeno" @click="abrirColheita(l.id)">
              <span class="material-symbols-outlined">agriculture</span>Colher
            </button>
          </footer>
        </article>

        <article v-for="o in ordens" :key="o.id" class="ordem-card" :style="{ '--cor': categoriaDe(o.categoria).cor }">
          <header>
            <div>
              <h4>{{ o.cultura_nome }}</h4>
              <small>{{ o.lote_codigo }} · mesa {{ o.mesa }} · {{ o.estufa_nome }}</small>
            </div>
            <span :class="['badge', prazo(o).classe]">{{ prazo(o).texto }}</span>
          </header>

          <div class="progresso">
            <div class="linha">
              <span>Colhido {{ formatarQuantidade(o.colhido_ate_agora) }} de {{ formatarQuantidade(o.esperado_lote) }} {{ rotuloUnidade(o.unidade) }}</span>
              <strong>{{ formatarQuantidade(percentualColhido(o)) }}%</strong>
            </div>
            <div class="prog-track"><div class="prog-fill" :style="{ width: `${Math.min(percentualColhido(o), 100)}%` }"></div></div>
            <small v-if="o.colheitas.length">{{ o.colheitas.length }} {{ o.colheitas.length === 1 ? 'colheita' : 'colheitas' }} · última em {{ formatarDataCurta(o.colheitas[0].data_colheita) }}</small>
            <small v-else>Nenhuma colheita ainda · prevista para {{ formatarData(o.data_prevista) }}</small>
            <small v-if="parseNumero(o.perda_no_cultivo)" class="perda-cultivo">
              Perdas no cultivo: {{ formatarQuantidade(o.perda_no_cultivo) }} {{ rotuloUnidade(o.unidade) }}
            </small>
          </div>

          <footer>
            <button type="button" class="btn-primary btn-pequeno" @click="abrirColheita(o.lote)">
              <span class="material-symbols-outlined">agriculture</span>{{ o.colheitas.length ? 'Colher mais' : 'Colher' }}
            </button>
            <button v-if="o.colheitas.length" type="button" class="btn-outline btn-pequeno" @click="ordemEncerrar = o">
              <span class="material-symbols-outlined">task_alt</span>Encerrar
            </button>
            <button v-else type="button" class="btn-icon" title="Cancelar ordem" @click="ordemCancelar = o">
              <span class="material-symbols-outlined">block</span>
            </button>
          </footer>
        </article>
      </div>

      <div v-else class="tabela-card">
        <table class="tabela-padrao">
          <thead>
            <tr>
              <th></th><th>Lote</th><th>Cultura</th><th>Mesa</th><th>{{ filtros.status === 'REALIZADA' ? 'Encerrada' : 'Cancelada' }}</th>
              <template v-if="filtros.status === 'REALIZADA'"><th>Esperado</th><th>Colhido</th><th>Perda</th></template>
              <th v-else>Motivo</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="o in ordens" :key="o.id">
              <tr :class="{ clicavel: o.colheitas.length }" @click="alternar(o)">
                <td class="col-seta">
                  <span v-if="o.colheitas.length" class="material-symbols-outlined">{{ aberta === o.id ? 'expand_less' : 'expand_more' }}</span>
                </td>
                <td class="font-mono">{{ o.lote_codigo }}</td>
                <td class="font-destaque">{{ o.cultura_nome }}</td>
                <td>{{ o.mesa }}</td>
                <td>{{ formatarData(o.encerrada_em) }}</td>
                <template v-if="filtros.status === 'REALIZADA'">
                  <td>{{ formatarQuantidade(o.esperado) }} {{ rotuloUnidade(o.unidade) }}</td>
                  <td>{{ formatarQuantidade(o.colhido) }} {{ rotuloUnidade(o.unidade) }}</td>
                  <td>
                    <div class="perda">
                      <span :class="['badge', classePerda(o)]">{{ formatarQuantidade(o.perda_pct) }}%</span>
                      <small class="texto-suave">{{ formatarQuantidade(o.perda) }} {{ rotuloUnidade(o.unidade) }}</small>
                    </div>
                  </td>
                </template>
                <td v-else>{{ o.observacao || '—' }}</td>
              </tr>
              <tr v-if="aberta === o.id" class="detalhe">
                <td></td>
                <td :colspan="filtros.status === 'REALIZADA' ? 7 : 5">
                  <ul class="lista-colheitas">
                    <li v-for="c in o.colheitas" :key="c.id">
                      <span>{{ formatarData(c.data_colheita) }}</span>
                      <strong>{{ formatarQuantidade(c.quantidade_colhida) }} {{ rotuloUnidade(c.unidade) }}</strong>
                      <span v-if="c.unidade_venda_nome" class="texto-suave">{{ formatarQuantidade(c.quantidade_unidades) }} × {{ c.unidade_venda_nome }}</span>
                      <span class="texto-suave">{{ c.funcionario_nome || 'Sistema' }}</span>
                      <span v-if="c.observacao" class="texto-suave">· {{ c.observacao }}</span>
                    </li>
                  </ul>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>

    <ColheitaModal v-if="modalColheita" :opcoes="opcoesDeColheita" :lote-inicial="modalColheita.lote"
                   @fechar="modalColheita = null" @salvo="aoAlterar(() => (modalColheita = null))" />

    <ModalFormulario v-if="ordemEncerrar" :titulo="`Encerrar colheita: ${ordemEncerrar.lote_codigo}`" estreito @fechar="ordemEncerrar = null">
      <form @submit.prevent="confirmarEncerramento">
        <dl class="fechamento">
          <div><dt>Esperado pela ficha</dt><dd>{{ formatarQuantidade(ordemEncerrar.esperado_lote) }} {{ rotuloUnidade(ordemEncerrar.unidade) }}</dd></div>
          <div><dt>Colhido ({{ ordemEncerrar.colheitas.length }}×)</dt><dd>{{ formatarQuantidade(ordemEncerrar.colhido_ate_agora) }} {{ rotuloUnidade(ordemEncerrar.unidade) }}</dd></div>
          <div :class="{ alerta: perdaAcima(ordemEncerrar) }">
            <dt>Perda calculada</dt>
            <dd>{{ formatarQuantidade(perdaPrevista(ordemEncerrar).quantidade) }} {{ rotuloUnidade(ordemEncerrar.unidade) }} ({{ formatarQuantidade(perdaPrevista(ordemEncerrar).pct) }}%)</dd>
          </div>
        </dl>
        <p v-if="parseNumero(ordemEncerrar.perda_no_cultivo)" class="texto-suave">
          Inclui {{ formatarQuantidade(ordemEncerrar.perda_no_cultivo) }} {{ rotuloUnidade(ordemEncerrar.unidade) }} perdidos durante o cultivo.
        </p>
        <p v-if="perdaAcima(ordemEncerrar)" class="aviso">
          Acima da perda esperada para {{ ordemEncerrar.cultura_nome }} ({{ formatarQuantidade(ordemEncerrar.fator_perda_padrao_pct) }}%).
        </p>
        <div class="form-group">
          <label for="encerrar-obs">Observação</label>
          <input id="encerrar-obs" v-model="observacaoEncerramento" type="text" placeholder="Opcional" />
        </div>
        <p class="texto-suave">O lote fica como colhido e a área da mesa é liberada.</p>
        <div class="modal-actions">
          <button type="button" class="btn-outline" :disabled="processando" @click="ordemEncerrar = null">Voltar</button>
          <button type="submit" class="btn-primary" :disabled="processando">Encerrar colheita</button>
        </div>
      </form>
    </ModalFormulario>

    <ModalConfirmacao
      :ativo="Boolean(ordemCancelar)"
      titulo="Cancelar ordem de colheita"
      :mensagem="ordemCancelar ? `Cancelar a ordem do lote ${ordemCancelar.lote_codigo}? O lote continua em cultivo e uma nova ordem pode ser aberta depois.` : ''"
      texto-confirmar="Cancelar ordem"
      texto-cancelar="Voltar"
      :processando="processando"
      @confirmar="confirmarCancelamento"
      @cancelar="ordemCancelar = null"
    />
  </PageLayout>
</template>

<script setup>
import { usePendencias } from '@/composables/usePendencias'
import { RouterLink } from 'vue-router'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import BotaoExportarCsv from '@/components/BotaoExportarCsv.vue'
import ErroCarregamento from '@/components/ErroCarregamento.vue'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import ModalConfirmacao from '@/components/ModalConfirmacao.vue'
import ModalFormulario from '@/components/ModalFormulario.vue'
import PageLayout from '@/components/PageLayout.vue'
import ColheitaModal from '@/components/producao/ColheitaModal.vue'
import colheitaService from '@/services/colheitaService'
import culturaService from '@/services/culturaService'
import loteService from '@/services/loteService'
import { csv } from '@/services/exportarCsv'
import { diasAte, formatarData, formatarDataCurta, formatarQuantidade, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { categoriaDe, rotuloUnidade } from '@/config/culturas'
import { alvoDeLote } from '@/config/producao'
import { useToastStore } from '@/stores/toast'

const route = useRoute()
const toastStore = useToastStore()

const ABAS = [
  { status: 'PENDENTE', nome: 'Pendentes', icone: 'pending_actions' },
  { status: 'REALIZADA', nome: 'Realizadas', icone: 'task_alt' },
  { status: 'CANCELADA', nome: 'Canceladas', icone: 'block' },
]
const { atualizar: atualizarPendencias } = usePendencias()
const filtros = reactive({ status: 'PENDENTE', cultura: '', inicio: '', fim: '', ordering: 'prevista' })

const ordens = ref([])
const pendentes = ref([])
const realizadas = ref([])
const lotesEmCultivo = ref([])
const culturas = ref([])
const carregando = ref(false)
const erro = ref('')
const processando = ref(false)
const aberta = ref(null)
const modalColheita = ref(null)
const ordemEncerrar = ref(null)
const ordemCancelar = ref(null)
const observacaoEncerramento = ref('')

const culturaPorId = computed(() => Object.fromEntries(culturas.value.map((c) => [c.id, c])))
const ordemPorLote = computed(() => Object.fromEntries(pendentes.value.map((o) => [o.lote, o])))
const opcoesDeColheita = computed(() =>
  lotesEmCultivo.value.map((l) => alvoDeLote(l, culturaPorId.value[l.cultura_id], ordemPorLote.value[l.id])))

const prontosSemOrdem = computed(() => lotesEmCultivo.value.filter((l) => l.status === 'PR' && !ordemPorLote.value[l.id]
  && (!filtros.cultura || String(l.cultura_id) === filtros.cultura)
  && (!filtros.inicio || l.data_prevista_colheita >= filtros.inicio)
  && (!filtros.fim || l.data_prevista_colheita <= filtros.fim)))
const totalPendentes = computed(() => pendentes.value.length
  + lotesEmCultivo.value.filter((l) => l.status === 'PR' && !ordemPorLote.value[l.id]).length)

const vazio = computed(() => ({
  PENDENTE: { titulo: 'Nenhuma colheita pendente', texto: 'Quando um lote chega à data prevista, ele aparece aqui para colher.' },
  REALIZADA: { titulo: 'Nenhuma colheita encerrada', texto: 'Encerre uma ordem para ver aqui o colhido e a perda calculada.' },
  CANCELADA: { titulo: 'Nenhuma ordem cancelada', texto: '' },
}[filtros.status]))

function somaPorUnidade(lista, campo) {
  const total = { KG: 0, UN: 0 }
  lista.forEach((o) => { total[o.unidade] += parseNumero(o[campo]) })
  return [total.KG && `${formatarQuantidade(total.KG)} kg`, total.UN && `${formatarQuantidade(total.UN)} un`]
    .filter(Boolean).join(' + ') || '—'
}

const kpis = computed(() => {
  const semOrdem = lotesEmCultivo.value.filter((l) => l.status === 'PR' && !ordemPorLote.value[l.id])
  const atrasadas = pendentes.value.filter((o) => diasAte(o.data_prevista) < 0).length
    + semOrdem.filter((l) => diasAte(l.data_prevista_colheita) < 0).length
  const esperado = realizadas.value.reduce((s, o) => s + parseNumero(o.esperado), 0)
  const perda = realizadas.value.reduce((s, o) => s + parseNumero(o.perda), 0)
  return [
    { rotulo: 'Colheitas pendentes', icone: 'pending_actions', valor: totalPendentes.value,
      detalhe: atrasadas ? `${atrasadas} ${atrasadas === 1 ? 'atrasada' : 'atrasadas'}` : 'nenhuma atrasada', classe: atrasadas ? 'kpi-alerta' : '' },
    { rotulo: 'Em andamento', icone: 'agriculture', valor: somaPorUnidade(pendentes.value, 'colhido_ate_agora'),
      detalhe: 'já colhido nas ordens abertas' },
    { rotulo: 'Colhido (encerradas)', icone: 'shopping_basket', valor: somaPorUnidade(realizadas.value, 'colhido'),
      detalhe: `${realizadas.value.length} ordens encerradas` },
    { rotulo: 'Perda média', icone: 'trending_down', valor: esperado ? `${formatarQuantidade((perda * 100) / esperado)}%` : '—',
      detalhe: 'sobre o esperado das encerradas' },
  ]
})

const percentualColhido = (o) => {
  const esperado = parseNumero(o.esperado_lote)
  return esperado ? (parseNumero(o.colhido_ate_agora) * 100) / esperado : 0
}

function prazo(o) {
  const dias = diasAte(o.data_prevista)
  if (dias < 0) return { texto: `Atrasada ${-dias}d`, classe: 'badge-out' }
  if (dias === 0) return { texto: 'Colher hoje', classe: 'badge-low' }
  return { texto: `Em ${dias} ${dias === 1 ? 'dia' : 'dias'}`, classe: dias <= 7 ? 'badge-low' : 'badge-good' }
}

function perdaPrevista(o) {
  const esperado = parseNumero(o.esperado_lote)
  const quantidade = Math.max(esperado - parseNumero(o.colhido_ate_agora), 0)
  return { quantidade, pct: esperado ? (quantidade * 100) / esperado : 0 }
}

const perdaAcima = (o) => perdaPrevista(o).pct > parseNumero(o.fator_perda_padrao_pct, 10)

function classePerda(o) {
  const padrao = parseNumero(o.fator_perda_padrao_pct, 10)
  const pct = parseNumero(o.perda_pct)
  if (pct <= padrao) return 'badge-good'
  return pct <= padrao * 2 ? 'badge-low' : 'badge-out'
}

function secoesDoCsv() {
  const aba = ABAS.find((a) => a.status === filtros.status).nome
  const semOrdem = filtros.status === 'PENDENTE'
    ? prontosSemOrdem.value.map((l) => ({
      lote_codigo: l.codigo, cultura_nome: l.cultura_nome, mesa: l.mesa, estufa_nome: l.estufa_nome,
      status_nome: 'Pronto, sem colheita iniciada', data_prevista: l.data_prevista_colheita,
      esperado: l.expectativa_ajustada ?? l.expectativa_producao, colhido_ate_agora: 0, unidade: l.unidade_producao,
      colheitas: [],
    }))
    : []
  const linhas = [...semOrdem, ...ordens.value]
  return [
    {
      titulo: `Ordens de colheita: ${aba}`,
      colunas: [
        { titulo: 'Lote', valor: (o) => o.lote_codigo },
        { titulo: 'Cultura', valor: (o) => o.cultura_nome },
        { titulo: 'Mesa', valor: (o) => o.mesa },
        { titulo: 'Estufa', valor: (o) => o.estufa_nome },
        { titulo: 'Status', valor: (o) => o.status_nome },
        { titulo: 'Data prevista', valor: (o) => csv.data(o.data_prevista) },
        { titulo: 'Encerrada em', valor: (o) => csv.data(o.encerrada_em) },
        { titulo: 'Esperado', valor: (o) => csv.numero(o.esperado) },
        { titulo: 'Colhido', valor: (o) => csv.numero(o.colhido_ate_agora) },
        { titulo: 'Perda', valor: (o) => csv.numero(o.perda) },
        { titulo: 'Perda (%)', valor: (o) => csv.numero(o.perda_pct, 1) },
        { titulo: 'Unidade', valor: (o) => csv.unidade(o.unidade) },
        { titulo: 'Colheitas', valor: (o) => o.colheitas.length },
      ],
      itens: linhas,
    },
    {
      titulo: 'Colheitas registradas nessas ordens',
      colunas: [
        { titulo: 'Data', valor: (c) => csv.data(c.data_colheita) },
        { titulo: 'Lote', valor: (c) => c.lote_codigo },
        { titulo: 'Cultura', valor: (c) => c.cultura_nome },
        { titulo: 'Mesa', valor: (c) => c.mesa },
        { titulo: 'Quantidade', valor: (c) => csv.numero(c.quantidade_colhida) },
        { titulo: 'Unidade', valor: (c) => csv.unidade(c.unidade) },
        { titulo: 'Embalagens', valor: (c) => (c.unidade_venda ? csv.numero(c.quantidade_unidades) : '') },
        { titulo: 'Embalagem', valor: (c) => c.unidade_venda_nome },
        { titulo: 'Responsável', valor: (c) => c.funcionario_nome },
        { titulo: 'Observação', valor: (c) => c.observacao },
      ],
      itens: ordens.value.flatMap((o) => o.colheitas),
    },
  ]
}

function alternar(o) {
  if (o.colheitas.length) aberta.value = aberta.value === o.id ? null : o.id
}

const paramsDaLista = () => Object.fromEntries(Object.entries({
  ...filtros, ordering: filtros.status === 'PENDENTE' ? filtros.ordering : filtros.ordering.replace('prevista', 'encerrada'),
}).filter(([, v]) => v))

async function carregar() {
  carregando.value = true
  erro.value = ''
  try {
    const [lista, abertas, encerradas, lotes, cult] = await Promise.all([
      colheitaService.listarOrdens(paramsDaLista()),
      colheitaService.listarOrdens({ status: 'PENDENTE' }),
      colheitaService.listarOrdens({ status: 'REALIZADA', cultura: filtros.cultura || undefined,
        inicio: filtros.inicio || undefined, fim: filtros.fim || undefined }),
      loteService.listar({ status: 'AT,PR' }),
      culturas.value.length ? culturas.value : culturaService.listar(),
    ])
    ordens.value = lista
    pendentes.value = abertas
    realizadas.value = encerradas
    lotesEmCultivo.value = lotes
    atualizarPendencias()
    culturas.value = cult
  } catch (err) {
    erro.value = mensagemDeErro(err, 'Não foi possível carregar as colheitas.')
  } finally {
    carregando.value = false
  }
}

watch(filtros, () => { aberta.value = null; carregar() })

function abrirColheita(loteId = null) {
  modalColheita.value = { lote: loteId }
}

async function aoAlterar(fecharModal) {
  fecharModal()
  await carregar()
}

async function confirmarEncerramento() {
  processando.value = true
  try {
    const ordem = await colheitaService.encerrarOrdem(ordemEncerrar.value.id, observacaoEncerramento.value)
    toastStore.success(`Colheita do lote ${ordem.lote_codigo} encerrada: perda de ${formatarQuantidade(ordem.perda_pct)}%.`)
    observacaoEncerramento.value = ''
    await aoAlterar(() => (ordemEncerrar.value = null))
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível encerrar a colheita.'))
  } finally {
    processando.value = false
  }
}

async function confirmarCancelamento() {
  processando.value = true
  try {
    await colheitaService.cancelarOrdem(ordemCancelar.value.id)
    toastStore.success('Ordem de colheita cancelada.')
    await aoAlterar(() => (ordemCancelar.value = null))
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível cancelar a ordem.'))
  } finally {
    processando.value = false
  }
}

onMounted(async () => {
  await carregar()
  const loteId = Number(route.query.lote)
  if (loteId && lotesEmCultivo.value.some((l) => l.id === loteId)) abrirColheita(loteId)
})
</script>

<style scoped>
.colheitas {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: 1rem;
}

.kpi-detalhe,
.texto-suave {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.kpi-detalhe {
  margin-top: 0.25rem;
}

.kpi-alerta .resumo-card-value {
  color: var(--accent-terracota);
}

.tabs-nav {
  margin-bottom: 0;
}

.contador {
  min-width: 1.3rem;
  padding: 0 0.35rem;
  border-radius: 999px;
  background: var(--accent-terracota);
  color: #fff;
  font-size: 0.72rem;
  line-height: 1.3rem;
  text-align: center;
}

.filtros-linha {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
}

.select-filtro,
.campo-data input {
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
  font-size: 0.9rem;
}

.campo-data {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.ordens-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 1rem;
}

.ordem-card {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-left: 4px solid var(--cor);
  border-radius: 12px;
}

.ordem-card header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
}

.ordem-card h4 {
  margin: 0;
}

.ordem-card header small {
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

.badge {
  white-space: nowrap;
}

.progresso {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.progresso .linha {
  display: flex;
  justify-content: space-between;
  font-size: 0.85rem;
}

.progresso .prog-fill {
  background: var(--cor);
}

.progresso small {
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.progresso .perda-cultivo {
  color: var(--accent-terracota);
}

.ordem-card footer {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-top: auto;
}

.btn-pequeno {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.4rem 0.85rem;
  font-size: 0.85rem;
}

.btn-pequeno .material-symbols-outlined {
  font-size: 1.1rem;
}

.clicavel {
  cursor: pointer;
}

.col-seta {
  width: 2rem;
  color: var(--color-text-muted);
}

.perda {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  white-space: nowrap;
}

.detalhe td {
  background: rgba(0, 0, 0, 0.02);
}

.lista-colheitas {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.lista-colheitas li {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  font-size: 0.85rem;
}

.fechamento {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
  margin: 0 0 0.75rem;
}

.fechamento div {
  padding: 0.6rem;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.03);
}

.fechamento dt {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.fechamento dd {
  margin: 0.2rem 0 0;
  font-weight: 700;
}

.fechamento .alerta {
  background: rgba(188, 108, 37, 0.12);
  color: var(--accent-terracota);
}

.aviso {
  color: var(--accent-terracota);
  font-size: 0.85rem;
}

@media (max-width: 600px) {
  .kpis {
    grid-template-columns: repeat(2, 1fr);
    gap: 0.75rem;
  }

  .fechamento {
    grid-template-columns: 1fr;
  }
}
</style>
