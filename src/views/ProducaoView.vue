<template>
  <PageLayout title="Produção" subtitle="O que está plantado em cada mesa e quando vai ser colhido">
    <template #header-actions>
      <BotaoExportarCsv :nome="`producao-${filtros.visao}`" :secoes="secoesDoCsv" :disabled="!resumo" />
      <button class="btn-primary" @click="abrirNovoLote()">
        <span class="material-symbols-outlined">add</span>
        Novo lote
      </button>
    </template>

    <div class="producao">
      <EstadoCarregamento v-if="carregando && !resumo" mensagem="Carregando a produção..." />
      <ErroCarregamento v-else-if="erro" :mensagem="erro" @tentar-novamente="carregarTudo" />

      <template v-else-if="resumo">
        <section class="kpis">
          <div v-for="kpi in kpis" :key="kpi.rotulo" :class="['resumo-card', kpi.classe]">
            <div class="resumo-card-label"><span class="material-symbols-outlined">{{ kpi.icone }}</span>{{ kpi.rotulo }}</div>
            <div class="resumo-card-value">{{ kpi.valor }}</div>
            <div class="kpi-detalhe">{{ kpi.detalhe }}</div>
          </div>
        </section>

        <div class="toolbar">
          <nav class="tabs-nav visoes" aria-label="Visões da produção">
            <button v-for="v in VISOES" :key="v.id" type="button" :class="['tab-btn', { active: filtros.visao === v.id }]"
                    @click="filtros.visao = v.id">
              <span class="material-symbols-outlined">{{ v.icone }}</span>{{ v.nome }}
            </button>
          </nav>
          <div v-if="VISOES_COM_FILTRO_DE_LOTES.includes(filtros.visao)" class="filtros-linha">
            <label class="search-box-estoque">
              <span class="material-symbols-outlined search-icon">search</span>
              <input v-model="filtros.busca" class="search-input" type="search" placeholder="Buscar lote ou cultura" aria-label="Buscar lote ou cultura" />
            </label>
            <select v-model="filtros.cultura" class="select-filtro" aria-label="Filtrar por cultura">
              <option value="">Todas as culturas</option>
              <option v-for="c in culturas" :key="c.id" :value="String(c.id)">{{ c.nome_cultura }}</option>
            </select>
            <select v-model="filtros.ordering" class="select-filtro" aria-label="Ordenar lotes">
              <option v-for="o in ORDENACOES" :key="o.valor" :value="o.valor">{{ o.nome }}</option>
            </select>
            <label class="alternar">
              <input v-model="filtros.encerrados" type="checkbox" />
              Incluir colhidos e perdidos
            </label>
          </div>
        </div>

        <EstadoVazio v-if="filtros.visao === 'estufas' && !capacidade.length" icone="warehouse"
                     titulo="Nenhuma estufa cadastrada" texto="Para plantar, cadastre antes as estufas e as mesas, cada uma com a área em m².">
          <RouterLink to="/layout" class="btn-primary">Cadastrar estufas e mesas</RouterLink>
        </EstadoVazio>
        <template v-else-if="filtros.visao === 'estufas'">
          <section v-for="estufa in capacidade" :key="estufa.estufa_id" class="estufa">
            <header class="estufa-cabecalho">
              <h3><span class="material-symbols-outlined">warehouse</span>{{ estufa.estufa }}</h3>
              <div class="ocupacao" :title="`${formatarQuantidade(estufa.area_ocupada)} de ${formatarQuantidade(estufa.area_total)} m² das mesas em uso`">
                <div class="prog-track"><div class="prog-fill" :style="{ width: `${estufa.percentual_ocupacao}%` }"></div></div>
                <span>{{ formatarQuantidade(estufa.area_ocupada) }} de {{ formatarQuantidade(estufa.area_total) }} m² ({{ estufa.percentual_ocupacao }}%)</span>
              </div>
              <select v-model="mesaPorEstufa[estufa.estufa_id]" class="select-filtro" :aria-label="`Mesa da ${estufa.estufa}`">
                <option value="">Todas as mesas</option>
                <option v-for="m in estufa.mesas" :key="m.mesa_id" :value="m.mesa_id">{{ m.mesa }}</option>
              </select>
            </header>

            <div v-if="lotesDaEstufa(estufa).length" class="lotes-grid">
              <LoteCard v-for="lote in lotesDaEstufa(estufa)" :key="lote.id" :lote="lote" :pode-cancelar="podeGerenciar"
                        :colhido="colhidoPorLote[lote.id] || 0"
                        @colher="abrirColheita" @perda="abrirPerda" @historico="abrirLote" @cancelar="pedirCancelamento"
                        @manejo="loteManejo = $event" />
            </div>
            <p v-else class="vazio">Nenhum lote {{ filtros.encerrados ? '' : 'em cultivo ' }}nesta estufa com esses filtros.</p>

            <div v-if="mesasLivres(estufa).length" class="mesas-livres">
              <span class="rotulo-livres">Área livre:</span>
              <button v-for="m in mesasLivres(estufa)" :key="m.mesa_id" type="button" class="chip-livre"
                      :title="`Plantar na mesa ${m.mesa}`" @click="abrirNovoLote(m.mesa_id)">
                <span class="material-symbols-outlined">add</span>
                {{ m.mesa }} · {{ formatarQuantidade(m.area_livre) }} m²
              </button>
            </div>
          </section>
        </template>

        <div v-else-if="filtros.visao === 'lista'" class="tabela-card">
          <table v-if="lotes.length" class="tabela-padrao">
            <thead>
              <tr>
                <th>Lote</th><th>Cultura</th><th>Mesa</th><th>Área</th><th>Plantio</th><th>Colheita prevista</th>
                <th>Ciclo</th><th>Esperado</th><th>Status</th><th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="lote in lotes" :key="lote.id">
                <td class="font-mono"><RouterLink :to="`/producao/lote/${lote.id}`" class="link-lote">{{ lote.codigo }}</RouterLink></td>
                <td class="font-destaque">{{ lote.cultura_nome }}</td>
                <td>{{ lote.mesa }}<small class="texto-suave"> · {{ lote.estufa_nome }}</small></td>
                <td>{{ formatarQuantidade(lote.area_m2) }} m²</td>
                <td>{{ formatarData(lote.data_plantio) }}</td>
                <td>
                  {{ formatarData(lote.data_prevista_colheita) }}
                  <small v-if="['AT', 'PR'].includes(lote.status)" class="texto-suave">({{ textoDias(lote.dias_restantes) }})</small>
                </td>
                <td class="col-ciclo">
                  <div class="prog-track"><div class="prog-fill" :style="{ width: `${lote.percentual_ciclo}%` }"></div></div>
                </td>
                <td>{{ formatarQuantidade(lote.expectativa_ajustada ?? lote.expectativa_producao) }} {{ rotuloUnidade(lote.unidade_producao) }}</td>
                <td><span :class="['badge', (STATUS_LOTE[lote.status] || {}).classe]">{{ lote.status_nome }}</span></td>
                <td class="acoes-linha">
                  <button v-if="['AT', 'PR'].includes(lote.status)" class="btn-icon" title="Colher" @click="abrirColheita(lote)">
                    <span class="material-symbols-outlined">agriculture</span>
                  </button>
                  <button v-if="['AT', 'PR'].includes(lote.status)" :class="['btn-icon', { 'btn-alerta': lote.manejo_atrasado }]"
                          :title="lote.manejos_pendentes ? `${lote.manejos_pendentes} manejo(s) para confirmar` : 'Manejo'"
                          @click="loteManejo = lote">
                    <span class="material-symbols-outlined">compost</span>
                  </button>
                  <button class="btn-icon" title="Abrir o lote" @click="abrirLote(lote)">
                    <span class="material-symbols-outlined">history</span>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
          <EstadoVazio v-else compacto texto="Nenhum lote com esses filtros." />
        </div>

        <CalendarioColheitas v-else-if="filtros.visao === 'calendario'" :lotes="lotes" @abrir="abrirLote" />

        <PrevisaoSafraPainel v-else-if="filtros.visao === 'previsao'" ref="painelPrevisao" :culturas="culturas"
                             @abrir="abrirLote" />

        <PerdasPainel v-else ref="painelPerdas" :culturas="culturas" />
      </template>
    </div>

    <NovoLoteModal v-if="novoLote" :culturas="culturas" :capacidade="capacidade" :mesa-inicial="novoLote.mesa"
                   @fechar="novoLote = null" @salvo="aoAlterar(() => (novoLote = null))" />
    <ColheitaModal v-if="loteColheita" :opcoes="[alvoDeLote(loteColheita, culturaPorId[loteColheita.cultura_id], ordemPorLote[loteColheita.id])]"
                   @fechar="loteColheita = null" @salvo="aoAlterar(() => (loteColheita = null))" />
    <PerdaModal v-if="lotePerda" :lote="lotePerda" @fechar="lotePerda = null" @salvo="aoAlterar(() => (lotePerda = null))" />
    <ManejoModal v-if="loteManejo" :lote="loteManejo" :cultura="culturaPorId[loteManejo.cultura_id]"
                 @fechar="loteManejo = null" @alterado="carregarTudo" />

    <ModalConfirmacao
      :ativo="Boolean(loteCancelar)"
      titulo="Cancelar plantio"
      :mensagem="loteCancelar ? `Cancelar o lote ${loteCancelar.codigo}? Os insumos baixados no plantio voltam ao estoque (estorno) e o lote é apagado. Use só para plantio lançado por engano.` : ''"
      texto-confirmar="Cancelar plantio"
      texto-cancelar="Voltar"
      :processando="processando"
      @confirmar="confirmarCancelamento"
      @cancelar="loteCancelar = null"
    />
  </PageLayout>
</template>

<script setup>
import { usePendencias } from '@/composables/usePendencias'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import BotaoExportarCsv from '@/components/BotaoExportarCsv.vue'
import ErroCarregamento from '@/components/ErroCarregamento.vue'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import ModalConfirmacao from '@/components/ModalConfirmacao.vue'
import PageLayout from '@/components/PageLayout.vue'
import CalendarioColheitas from '@/components/producao/CalendarioColheitas.vue'
import ColheitaModal from '@/components/producao/ColheitaModal.vue'
import PerdaModal from '@/components/producao/PerdaModal.vue'
import PerdasPainel from '@/components/producao/PerdasPainel.vue'
import PrevisaoSafraPainel from '@/components/producao/PrevisaoSafraPainel.vue'
import LoteCard from '@/components/producao/LoteCard.vue'
import ManejoModal from '@/components/producao/ManejoModal.vue'
import NovoLoteModal from '@/components/producao/NovoLoteModal.vue'
import culturaService from '@/services/culturaService'
import colheitaService from '@/services/colheitaService'
import loteService from '@/services/loteService'
import { csv } from '@/services/exportarCsv'
import { alvoDeLote } from '@/config/producao'
import { formatarData, formatarQuantidade, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { STATUS_LOTE, rotuloUnidade } from '@/config/culturas'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'

const route = useRoute()
const { atualizar: atualizarPendencias } = usePendencias()
const router = useRouter()
const authStore = useAuthStore()
const toastStore = useToastStore()

const VISOES = [
  { id: 'estufas', nome: 'Por estufa', icone: 'warehouse' },
  { id: 'lista', nome: 'Lista', icone: 'table_rows' },
  { id: 'calendario', nome: 'Calendário', icone: 'calendar_month' },
  { id: 'previsao', nome: 'Previsão', icone: 'insights' },
  { id: 'perdas', nome: 'Perdas', icone: 'heart_broken' },
]
const VISOES_COM_FILTRO_DE_LOTES = ['estufas', 'lista', 'calendario']
const ORDENACOES = [
  { valor: 'colheita', nome: 'Colheita mais próxima' },
  { valor: '-colheita', nome: 'Colheita mais distante' },
  { valor: 'plantio', nome: 'Plantio mais antigo' },
  { valor: '-plantio', nome: 'Plantio mais recente' },
]
const PADRAO = { visao: 'estufas', busca: '', cultura: '', ordering: 'colheita', encerrados: false }

const filtros = reactive(Object.fromEntries(Object.entries(PADRAO).map(([campo, padrao]) => {
  const valor = route.query[campo]
  return [campo, valor === undefined ? padrao : (typeof padrao === 'boolean' ? valor === '1' : valor)]
})))

const resumo = ref(null)
const capacidade = ref([])
const lotes = ref([])
const culturas = ref([])
const carregando = ref(false)
const erro = ref('')
const processando = ref(false)
const mesaPorEstufa = reactive({})

const novoLote = ref(null)
const loteColheita = ref(null)
const abrirLote = (lote) => router.push(`/producao/lote/${lote.id}`)
const lotePerda = ref(null)
const loteManejo = ref(null)
const painelPerdas = ref(null)
const painelPrevisao = ref(null)
const loteCancelar = ref(null)

const podeGerenciar = computed(() => Boolean(authStore.isGerente || authStore.isAdmin))
const ordensAbertas = ref([])
const culturaPorId = computed(() => Object.fromEntries(culturas.value.map((c) => [c.id, c])))
const ordemPorLote = computed(() => Object.fromEntries(ordensAbertas.value.map((o) => [o.lote, o])))
const colhidoPorLote = computed(() =>
  Object.fromEntries(ordensAbertas.value.map((o) => [o.lote, parseNumero(o.colhido_ate_agora)])))
function textoPrevisao(janela) {
  const partes = []
  if (parseNumero(janela.KG)) partes.push(`${formatarQuantidade(janela.KG)} kg`)
  if (parseNumero(janela.UN)) partes.push(`${formatarQuantidade(janela.UN)} un`)
  return partes.join(' + ') || '—'
}

const kpis = computed(() => {
  const r = resumo.value
  const total = parseNumero(r.area_total_m2)
  const ocupada = parseNumero(r.area_ocupada_m2)
  return [
    { rotulo: 'Área em uso', icone: 'square_foot', valor: `${formatarQuantidade(ocupada)} m²`,
      detalhe: `de ${formatarQuantidade(total)} m² (${total ? Math.round((ocupada * 100) / total) : 0}%) · ${formatarQuantidade(r.area_livre_m2)} m² livres` },
    { rotulo: 'Colheita em 7 dias', icone: 'event_upcoming', valor: textoPrevisao(r.previsao_colheita['7']),
      detalhe: `15 dias: ${textoPrevisao(r.previsao_colheita['15'])}` },
    { rotulo: 'Colheita em 30 dias', icone: 'calendar_month', valor: textoPrevisao(r.previsao_colheita['30']),
      detalhe: 'pela previsão de safra (histórico e época)' },
    { rotulo: 'Prontos para colher', icone: 'agriculture', valor: r.prontos_para_colher,
      detalhe: r.atrasados ? `${r.atrasados} atrasados` : `${r.lotes_em_cultivo} lotes em cultivo`,
      classe: r.atrasados ? 'kpi-alerta' : '' },
    { rotulo: 'Manejos para confirmar', icone: 'compost', valor: r.manejos_pendentes,
      detalhe: r.manejos_atrasados ? `${r.manejos_atrasados} atrasados há mais de 2 dias` : 'sugeridos pela ficha técnica',
      classe: r.manejos_atrasados ? 'kpi-alerta' : '' },
  ]
})

function lotesVisiveis() {
  if (filtros.visao !== 'estufas') return lotes.value
  return capacidade.value.flatMap((estufa) => lotesDaEstufa(estufa))
}

function secoesDoCsv() {
  if (filtros.visao === 'previsao') return painelPrevisao.value?.secoesDoCsv() || []
  if (filtros.visao === 'perdas') return painelPerdas.value?.secoesDoCsv() || []
  return [{
    colunas: [
      { titulo: 'Lote', valor: (l) => l.codigo },
      { titulo: 'Cultura', valor: (l) => l.cultura_nome },
      { titulo: 'Estufa', valor: (l) => l.estufa_nome },
      { titulo: 'Mesa', valor: (l) => l.mesa },
      { titulo: 'Área (m²)', valor: (l) => csv.numero(l.area_m2) },
      { titulo: 'Plantio', valor: (l) => csv.data(l.data_plantio) },
      { titulo: 'Colheita prevista', valor: (l) => csv.data(l.data_prevista_colheita) },
      { titulo: 'Dias restantes', valor: (l) => (['AT', 'PR'].includes(l.status) ? l.dias_restantes : '') },
      { titulo: 'Ciclo (%)', valor: (l) => l.percentual_ciclo },
      { titulo: 'Status', valor: (l) => l.status_nome },
      { titulo: 'Esperado', valor: (l) => csv.numero(l.expectativa_ajustada ?? l.expectativa_producao) },
      { titulo: 'Já colhido', valor: (l) => csv.numero(colhidoPorLote.value[l.id]) },
      { titulo: 'Perda no cultivo', valor: (l) => csv.numero(l.perda_acumulada) },
      { titulo: 'Unidade', valor: (l) => csv.unidade(l.unidade_producao) },
      { titulo: 'Manejos pendentes', valor: (l) => l.manejos_pendentes },
      { titulo: 'Manejo atrasado', valor: (l) => csv.simNao(l.manejo_atrasado) },
    ],
    itens: lotesVisiveis(),
  }]
}

function lotesDaEstufa(estufa) {
  const mesa = mesaPorEstufa[estufa.estufa_id]
  return lotes.value.filter((l) => l.estufa_id === estufa.estufa_id && (!mesa || l.mesa_id === mesa))
}

function mesasLivres(estufa) {
  const mesa = mesaPorEstufa[estufa.estufa_id]
  return estufa.mesas.filter((m) => parseNumero(m.area_livre) > 0 && m.status_mesa !== 'manutencao' && (!mesa || m.mesa_id === mesa))
}

function textoDias(dias) {
  if (dias < 0) return `atrasado ${-dias}d`
  return dias === 0 ? 'hoje' : `em ${dias}d`
}

const paramsDosLotes = () => ({
  busca: filtros.busca || undefined,
  cultura: filtros.cultura || undefined,
  ordering: filtros.ordering,
  status: filtros.encerrados ? undefined : 'AT,PR',
})

async function carregarLotes() {
  lotes.value = await loteService.listar(paramsDosLotes())
}

async function carregarTudo() {
  carregando.value = true
  erro.value = ''
  try {
    const [r, cap, lista, cult, ordens] = await Promise.all([
      loteService.resumo(), loteService.capacidade(), loteService.listar(paramsDosLotes()), culturaService.listar(),
      colheitaService.listarOrdens({ status: 'PENDENTE' }),
    ])
    resumo.value = r
    capacidade.value = cap
    cap.forEach((e) => { if (!(e.estufa_id in mesaPorEstufa)) mesaPorEstufa[e.estufa_id] = '' })
    lotes.value = lista
    culturas.value = cult
    ordensAbertas.value = ordens
    painelPerdas.value?.carregar()
    painelPrevisao.value?.carregar()
    atualizarPendencias()
  } catch (err) {
    erro.value = mensagemDeErro(err, 'Não foi possível carregar a produção.')
  } finally {
    carregando.value = false
  }
}

let espera = null
watch(filtros, () => {
  const query = Object.fromEntries(Object.entries(filtros)
    .filter(([campo, valor]) => valor !== PADRAO[campo])
    .map(([campo, valor]) => [campo, typeof valor === 'boolean' ? '1' : valor]))
  router.replace({ query })
  clearTimeout(espera)
  espera = setTimeout(() => carregarLotes().catch((err) => toastStore.error(mensagemDeErro(err))), 300)
})

async function aoAlterar(fecharModal) {
  fecharModal()
  await carregarTudo()
}

function abrirNovoLote(mesa = null) {
  novoLote.value = { mesa }
}

function abrirColheita(lote) {
  loteColheita.value = lote
}

function abrirPerda(lote) {
  lotePerda.value = lote
}

function pedirCancelamento(lote) {
  loteCancelar.value = lote
}

async function confirmarCancelamento() {
  processando.value = true
  try {
    await loteService.cancelar(loteCancelar.value.id)
    toastStore.success(`Plantio ${loteCancelar.value.codigo} cancelado; insumos devolvidos ao estoque.`)
    await aoAlterar(() => (loteCancelar.value = null))
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível cancelar o plantio.'))
  } finally {
    processando.value = false
  }
}

onMounted(carregarTudo)
</script>

<style scoped>
.producao {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: 1rem;
}

.kpi-detalhe,
.texto-suave,
.vazio {
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

.kpi-detalhe {
  margin-top: 0.25rem;
}

.kpi-alerta .resumo-card-value {
  color: var(--accent-terracota);
}

.toolbar {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.visoes {
  margin-bottom: 0;
}

.filtros-linha {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.filtros-linha .search-box-estoque {
  width: 240px;
}

.select-filtro {
  padding: 0.6rem 0.8rem;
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

.estufa {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.estufa-cabecalho {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.25rem;
}

.estufa-cabecalho h3 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  font-size: 1.1rem;
}

.ocupacao {
  flex: 1;
  min-width: 220px;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.ocupacao .prog-track {
  flex: 1;
  max-width: 260px;
}

.lotes-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: 1rem;
}

.mesas-livres {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.rotulo-livres {
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.chip-livre {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  padding: 0.35rem 0.75rem;
  border: 1px dashed var(--primary-green);
  border-radius: 999px;
  background: transparent;
  color: var(--primary-green);
  font-size: 0.85rem;
  cursor: pointer;
}

.chip-livre .material-symbols-outlined {
  font-size: 1rem;
}

.chip-livre:hover {
  background: rgba(88, 129, 87, 0.08);
}

.col-ciclo {
  min-width: 90px;
}

.acoes-linha {
  display: flex;
  gap: 0.25rem;
}

@media (max-width: 600px) {
  .filtros-linha .search-box-estoque,
  .select-filtro {
    width: 100%;
  }

  .kpis {
    grid-template-columns: repeat(2, 1fr);
    gap: 0.75rem;
  }
}
.link-lote {
  color: var(--primary-green);
  font-weight: 600;
  text-decoration: none;
}

.link-lote:hover {
  text-decoration: underline;
}
</style>
