<template>
  <PageLayout title="Colheitas" subtitle="O que foi colhido de cada lote e a perda calculada sobre o esperado">
    <template #header-actions>
      <button class="btn-primary" :disabled="!lotesParaColher.length" @click="abrirColheita()">
        <span class="material-symbols-outlined">add</span>
        Registrar colheita
      </button>
    </template>

    <div class="colheitas">
      <section v-if="colheitas.length || lotesParaColher.length" class="kpis">
        <div v-for="kpi in kpis" :key="kpi.rotulo" :class="['resumo-card', kpi.classe]">
          <div class="resumo-card-label"><span class="material-symbols-outlined">{{ kpi.icone }}</span>{{ kpi.rotulo }}</div>
          <div class="resumo-card-value">{{ kpi.valor }}</div>
          <div class="kpi-detalhe">{{ kpi.detalhe }}</div>
        </div>
      </section>

      <div class="filtros-linha">
        <select v-model="filtros.cultura" class="select-filtro" aria-label="Filtrar por cultura">
          <option value="">Todas as culturas</option>
          <option v-for="c in culturas" :key="c.id" :value="String(c.id)">{{ c.nome_cultura }}</option>
        </select>
        <label class="campo-data">De <input v-model="filtros.inicio" type="date" aria-label="Colhidas a partir de" /></label>
        <label class="campo-data">Até <input v-model="filtros.fim" type="date" aria-label="Colhidas até" /></label>
      </div>

      <EstadoCarregamento v-if="carregando && !colheitas.length" mensagem="Carregando colheitas..." />
      <ErroCarregamento v-else-if="erro" :mensagem="erro" @tentar-novamente="carregar" />

      <div v-else-if="colheitas.length" class="tabela-card">
        <table class="tabela-padrao">
          <thead>
            <tr>
              <th>Data</th><th>Lote</th><th>Cultura</th><th>Mesa</th><th>Esperado</th><th>Colhido</th>
              <th>Perda</th><th>Responsável</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="c in colheitas" :key="c.id" :title="c.observacao || ''">
              <td>{{ formatarData(c.data_colheita) }}</td>
              <td class="font-mono">{{ c.lote_codigo }}</td>
              <td class="font-destaque">{{ c.cultura_nome }}</td>
              <td>{{ c.mesa }}</td>
              <td>{{ formatarQuantidade(c.quantidade_esperada) }} {{ rotuloUnidade(c.unidade) }}</td>
              <td>{{ formatarQuantidade(c.quantidade_colhida) }} {{ rotuloUnidade(c.unidade) }}</td>
              <td>
                <div class="perda">
                  <span :class="['badge', classePerda(c)]">{{ formatarQuantidade(percentualPerda(c)) }}%</span>
                  <small class="texto-suave">{{ formatarQuantidade(c.quantidade_perda) }} {{ rotuloUnidade(c.unidade) }}</small>
                </div>
              </td>
              <td>{{ c.funcionario_nome || 'Sistema' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <EstadoVazio v-else icone="agriculture" titulo="Nenhuma colheita no período"
                   texto="Quando um lote chegar ao fim do ciclo, registre aqui o total colhido.">
        <button v-if="lotesParaColher.length" class="btn-primary" @click="abrirColheita()">Registrar colheita</button>
      </EstadoVazio>
    </div>

    <ColheitaModal v-if="modalAberto" :lotes="lotesParaColher" :lote-inicial="loteInicial"
                   :perda-padrao-por-cultura="perdaPadraoPorCultura" @fechar="modalAberto = false" @salvo="aoSalvar" />
  </PageLayout>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ErroCarregamento from '@/components/ErroCarregamento.vue'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import PageLayout from '@/components/PageLayout.vue'
import ColheitaModal from '@/components/producao/ColheitaModal.vue'
import colheitaService from '@/services/colheitaService'
import culturaService from '@/services/culturaService'
import loteService from '@/services/loteService'
import { formatarData, formatarQuantidade, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { rotuloUnidade } from '@/config/culturas'

const route = useRoute()

const filtros = reactive({ cultura: '', inicio: '', fim: '' })
const colheitas = ref([])
const culturas = ref([])
const lotesParaColher = ref([])
const carregando = ref(false)
const erro = ref('')
const modalAberto = ref(false)
const loteInicial = ref(null)

const perdaPadraoPorCultura = computed(() =>
  Object.fromEntries(culturas.value.map((c) => [c.id, parseNumero(c.fator_perda_padrao_pct)])))

function somaPorUnidade(campo) {
  const total = { KG: 0, UN: 0 }
  colheitas.value.forEach((c) => { total[c.unidade] += parseNumero(c[campo]) })
  const partes = []
  if (total.KG) partes.push(`${formatarQuantidade(total.KG)} kg`)
  if (total.UN) partes.push(`${formatarQuantidade(total.UN)} un`)
  return partes.join(' + ') || '—'
}

// Resumo do período filtrado; a perda média pesa cada colheita pelo esperado dela
const kpis = computed(() => {
  const esperado = colheitas.value.reduce((s, c) => s + parseNumero(c.quantidade_esperada), 0)
  const perda = colheitas.value.reduce((s, c) => s + parseNumero(c.quantidade_perda), 0)
  const prontos = lotesParaColher.value.filter((l) => l.status === 'PR').length
  return [
    { rotulo: 'Colheitas', icone: 'agriculture', valor: colheitas.value.length,
      detalhe: filtros.inicio || filtros.fim || filtros.cultura ? 'no filtro aplicado' : 'registradas' },
    { rotulo: 'Total colhido', icone: 'shopping_basket', valor: somaPorUnidade('quantidade_colhida'),
      detalhe: `esperado: ${somaPorUnidade('quantidade_esperada')}` },
    { rotulo: 'Perda média', icone: 'trending_down',
      valor: esperado ? `${formatarQuantidade((perda * 100) / esperado)}%` : '—', detalhe: 'sobre o esperado pela ficha' },
    { rotulo: 'Prontos para colher', icone: 'event_available', valor: prontos,
      detalhe: `${lotesParaColher.value.length} lotes em cultivo`, classe: prontos ? 'kpi-alerta' : '' },
  ]
})

const percentualPerda = (c) => {
  const esperado = parseNumero(c.quantidade_esperada)
  return esperado ? (parseNumero(c.quantidade_perda) * 100) / esperado : 0
}

function classePerda(c) {
  const cultura = culturas.value.find((x) => x.nome_cultura === c.cultura_nome)
  const padrao = parseNumero(cultura?.fator_perda_padrao_pct, 10)
  const pct = percentualPerda(c)
  if (pct <= padrao) return 'badge-good'
  return pct <= padrao * 2 ? 'badge-low' : 'badge-out'
}

async function carregar() {
  carregando.value = true
  erro.value = ''
  try {
    const params = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v))
    const [lista, cult, lotes] = await Promise.all([
      colheitaService.listar(params), culturaService.listar(), loteService.listar({ status: 'AT,PR' }),
    ])
    colheitas.value = lista
    culturas.value = cult
    lotesParaColher.value = lotes
  } catch (err) {
    erro.value = mensagemDeErro(err, 'Não foi possível carregar as colheitas.')
  } finally {
    carregando.value = false
  }
}

watch(filtros, carregar)

function abrirColheita(loteId = null) {
  loteInicial.value = loteId
  modalAberto.value = true
}

async function aoSalvar() {
  modalAberto.value = false
  await carregar()
}

onMounted(async () => {
  await carregar()
  // /colheitas?lote=12 abre direto a colheita daquele lote
  const loteId = Number(route.query.lote)
  if (loteId && lotesParaColher.value.some((l) => l.id === loteId)) abrirColheita(loteId)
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

.kpi-detalhe {
  margin-top: 0.25rem;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.kpi-alerta .resumo-card-value {
  color: var(--accent-terracota);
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

.texto-suave {
  color: var(--color-text-muted);
}

.perda {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  white-space: nowrap;
}

@media (max-width: 600px) {
  .kpis {
    grid-template-columns: repeat(2, 1fr);
    gap: 0.75rem;
  }
}
</style>
