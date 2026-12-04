<template>
  <PageLayout :title="lote ? `${lote.cultura_nome} · ${lote.codigo}` : 'Lote'" :subtitle="subtitulo">
    <template #header-actions>
      <BotaoExportarCsv :nome="`lote-${lote?.codigo || route.params.id}`" :secoes="secoesDoCsv" :disabled="!lote" />
      <RouterLink to="/producao" class="btn-outline btn-com-icone">
        <span class="material-symbols-outlined">arrow_back</span>Produção
      </RouterLink>
    </template>

    <EstadoCarregamento v-if="carregando && !lote" mensagem="Carregando o lote..." />
    <ErroCarregamento v-else-if="erro && !lote" :mensagem="erro" @tentar-novamente="carregar" />

    <div v-else-if="lote" class="lote-pagina">
      <div class="coluna">
        <LoteCard :lote="lote" :colhido="colhido" :pode-cancelar="podeGerenciar" @colher="modal = 'colheita'"
                  @perda="modal = 'perda'" @manejo="modal = 'manejo'" @cancelar="modal = 'cancelar'"
                  @historico="rolarParaLinhaDoTempo" />

        <section class="painel">
          <h3><span class="material-symbols-outlined">monitoring</span>Números do lote</h3>
          <dl class="numeros">
            <div><dt>Esperado pela ficha</dt><dd>{{ qtd(lote.expectativa_producao) }}</dd></div>
            <div v-if="lote.previsao">
              <dt>Previsão (histórico e época)</dt>
              <dd>{{ qtd(lote.previsao.total) }}</dd>
              <small>faixa {{ formatarQuantidade(lote.previsao.total_minimo) }}–{{ qtd(lote.previsao.total_maximo) }}</small>
            </div>
            <div><dt>Perdas no cultivo</dt><dd>{{ parseNumero(lote.perda_acumulada) ? qtd(lote.perda_acumulada) : '—' }}</dd></div>
            <div><dt>Colhido</dt><dd>{{ totalColhido ? qtd(totalColhido) : '—' }}</dd></div>
            <div v-if="lote.previsao">
              <dt>Janela de colheita prevista</dt>
              <dd>{{ periodo(lote.previsao.inicio, lote.previsao.fim) }}</dd>
            </div>
            <div><dt>Área · plantas</dt><dd>{{ formatarQuantidade(lote.area_m2) }} m² · {{ formatarQuantidade(lote.quantidade_plantas_estimada) }}</dd></div>
          </dl>
        </section>

        <section v-if="ordens.length" class="painel">
          <h3><span class="material-symbols-outlined">agriculture</span>Colheita</h3>
          <ul class="ordens">
            <li v-for="o in ordens" :key="o.id">
              <span :class="['badge', CLASSE_ORDEM[o.status]]">{{ o.status_nome }}</span>
              <span v-if="o.status === 'REALIZADA'">
                {{ qtd(o.colhido) }} de {{ qtd(o.esperado) }} · perda de {{ formatarQuantidade(o.perda_pct) }}%
              </span>
              <span v-else-if="o.status === 'PENDENTE'">
                {{ qtd(o.colhido_ate_agora) }} colhidos em {{ o.colheitas.length }} {{ o.colheitas.length === 1 ? 'colheita' : 'colheitas' }}
              </span>
              <span v-else>{{ o.observacao || 'Cancelada' }}</span>
            </li>
          </ul>
          <RouterLink to="/colheitas" class="link">Ver em Colheitas →</RouterLink>
        </section>
      </div>

      <section ref="linhaDoTempo" class="painel coluna-tempo">
        <h3><span class="material-symbols-outlined">timeline</span>Linha do tempo</h3>
        <LinhaDoTempoLote :lote-id="lote.id" :versao="versao" />
      </section>
    </div>

    <ColheitaModal v-if="modal === 'colheita'" :opcoes="[alvoDeLote(lote, cultura, ordemAberta)]" :lote-inicial="lote.id"
                   @fechar="modal = null" @salvo="depoisDeAlterar" />
    <PerdaModal v-if="modal === 'perda'" :lote="lote" @fechar="modal = null" @salvo="depoisDeAlterar" />
    <ManejoModal v-if="modal === 'manejo'" :lote="lote" :cultura="cultura" @fechar="modal = null" @alterado="depoisDeAlterar(false)" />
    <ModalConfirmacao
      :ativo="modal === 'cancelar'"
      titulo="Cancelar plantio"
      :mensagem="`Cancelar o lote ${lote?.codigo}? Os insumos baixados no plantio voltam ao estoque (estorno) e o lote é apagado. Use só para plantio lançado por engano.`"
      texto-confirmar="Cancelar plantio"
      texto-cancelar="Voltar"
      :processando="processando"
      @confirmar="cancelarPlantio"
      @cancelar="modal = null"
    />
  </PageLayout>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import BotaoExportarCsv from '@/components/BotaoExportarCsv.vue'
import ErroCarregamento from '@/components/ErroCarregamento.vue'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import ModalConfirmacao from '@/components/ModalConfirmacao.vue'
import PageLayout from '@/components/PageLayout.vue'
import ColheitaModal from '@/components/producao/ColheitaModal.vue'
import LinhaDoTempoLote from '@/components/producao/LinhaDoTempoLote.vue'
import LoteCard from '@/components/producao/LoteCard.vue'
import ManejoModal from '@/components/producao/ManejoModal.vue'
import PerdaModal from '@/components/producao/PerdaModal.vue'
import { alvoDeLote } from '@/config/producao'
import colheitaService from '@/services/colheitaService'
import culturaService from '@/services/culturaService'
import loteService from '@/services/loteService'
import { csv } from '@/services/exportarCsv'
import { formatarData, formatarDataCurta, formatarQuantidade, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { rotuloUnidade } from '@/config/culturas'
import { usePendencias } from '@/composables/usePendencias'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const toastStore = useToastStore()
const { atualizar: atualizarPendencias } = usePendencias()

const CLASSE_ORDEM = { PENDENTE: 'badge-low', REALIZADA: 'badge-good', CANCELADA: 'badge-neutro' }

const lote = ref(null)
const cultura = ref(null)
const ordens = ref([])
const carregando = ref(false)
const erro = ref('')
const modal = ref(null)
const processando = ref(false)
const versao = ref(0)
const linhaDoTempo = ref(null)

const podeGerenciar = computed(() => Boolean(authStore.isGerente || authStore.isAdmin))
const ordemAberta = computed(() => ordens.value.find((o) => o.status === 'PENDENTE') || null)
const colhido = computed(() => parseNumero(ordemAberta.value?.colhido_ate_agora))
const totalColhido = computed(() => ordens.value.reduce((soma, o) => soma
  + (o.status === 'REALIZADA' ? parseNumero(o.colhido) : o.status === 'PENDENTE' ? parseNumero(o.colhido_ate_agora) : 0), 0))
const subtitulo = computed(() => (lote.value
  ? `Mesa ${lote.value.mesa} · ${lote.value.estufa_nome || 'sem estufa'} · plantado em ${formatarData(lote.value.data_plantio)}`
  : ''))

const qtd = (valor) => `${formatarQuantidade(valor)} ${rotuloUnidade(lote.value?.unidade_producao)}`
const periodo = (inicio, fim) => (inicio === fim ? formatarDataCurta(inicio) : `${formatarDataCurta(inicio)} a ${formatarDataCurta(fim)}`)

async function secoesDoCsv() {
  const l = lote.value
  const unidade = csv.unidade(l.unidade_producao)
  const eventos = await loteService.historico(l.id)
  return [
    {
      titulo: `Lote ${l.codigo}`,
      colunas: [{ titulo: 'Campo', valor: (c) => c[0] }, { titulo: 'Valor', valor: (c) => c[1] }],
      itens: [
        ['Cultura', l.cultura_nome],
        ['Estufa', l.estufa_nome],
        ['Mesa', l.mesa],
        ['Área (m²)', csv.numero(l.area_m2)],
        ['Plantio', csv.data(l.data_plantio)],
        ['Colheita prevista', csv.data(l.data_prevista_colheita)],
        ['Ciclo (dias)', l.ciclo_dias],
        ['Status', l.status_nome],
        ['Plantas estimadas', l.quantidade_plantas_estimada],
        [`Produção esperada (${unidade})`, csv.numero(l.expectativa_ajustada ?? l.expectativa_producao)],
        [`Perda no cultivo (${unidade})`, csv.numero(l.perda_acumulada)],
        [`Total colhido (${unidade})`, csv.numero(totalColhido.value)],
        ['Manejos pendentes', l.manejos_pendentes],
        ['Observações', l.observacoes],
      ],
    },
    {
      titulo: 'Ordens de colheita',
      colunas: [
        { titulo: 'Status', valor: (o) => o.status_nome },
        { titulo: 'Data prevista', valor: (o) => csv.data(o.data_prevista) },
        { titulo: 'Encerrada em', valor: (o) => csv.data(o.encerrada_em) },
        { titulo: 'Esperado', valor: (o) => csv.numero(o.esperado) },
        { titulo: 'Colhido', valor: (o) => csv.numero(o.colhido_ate_agora) },
        { titulo: 'Perda (%)', valor: (o) => csv.numero(o.perda_pct, 1) },
        { titulo: 'Colheitas', valor: (o) => o.colheitas.length },
      ],
      itens: ordens.value,
    },
    {
      titulo: 'Linha do tempo',
      colunas: [
        { titulo: 'Data e hora', valor: (e) => csv.dataHora(e.data_hora) },
        { titulo: 'Tipo', valor: (e) => e.tipo_nome },
        { titulo: 'Descrição', valor: (e) => e.descricao },
        { titulo: 'Responsável', valor: (e) => e.usuario },
      ],
      itens: eventos,
    },
  ]
}

async function carregar() {
  carregando.value = true
  erro.value = ''
  try {
    const id = Number(route.params.id)
    const [dados, lista] = await Promise.all([loteService.obter(id), colheitaService.listarOrdens({ lote: id })])
    lote.value = dados
    ordens.value = lista
    const culturas = await culturaService.listar()
    cultura.value = culturas.find((c) => c.id === dados.cultura_id) || null
  } catch (err) {
    erro.value = mensagemDeErro(err, 'Não foi possível carregar o lote.')
  } finally {
    carregando.value = false
  }
}

async function depoisDeAlterar(fechar = true) {
  if (fechar) modal.value = null
  versao.value += 1
  atualizarPendencias()
  await carregar()
}

async function cancelarPlantio() {
  processando.value = true
  try {
    await loteService.cancelar(lote.value.id)
    toastStore.success(`Plantio ${lote.value.codigo} cancelado; insumos devolvidos ao estoque.`)
    atualizarPendencias()
    router.push('/producao')
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível cancelar o plantio.'))
  } finally {
    processando.value = false
    modal.value = null
  }
}

function rolarParaLinhaDoTempo() {
  linhaDoTempo.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

watch(() => route.params.id, (id) => { if (id) carregar() }, { immediate: true })
</script>

<style scoped>
.lote-pagina {
  display: grid;
  grid-template-columns: minmax(0, 420px) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}

.coluna {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.painel {
  padding: 1rem 1.25rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.painel h3 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0 0 0.9rem;
  font-size: 1.05rem;
}

.numeros {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.9rem;
  margin: 0;
}

.numeros div {
  display: flex;
  flex-direction: column;
}

.numeros dt,
.numeros small {
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.numeros dd {
  margin: 0.1rem 0 0;
  font-weight: 700;
}

.ordens {
  margin: 0 0 0.75rem;
  padding: 0;
  list-style: none;
  font-size: 0.9rem;
}

.ordens li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0;
}

.link {
  color: var(--primary-green);
  font-weight: 600;
  font-size: 0.9rem;
  text-decoration: none;
}

.btn-com-icone {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  text-decoration: none;
}

@media (max-width: 960px) {
  .lote-pagina {
    grid-template-columns: 1fr;
  }
}
</style>
