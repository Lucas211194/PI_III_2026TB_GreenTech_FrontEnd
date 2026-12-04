<template>
  <section class="previsao">
    <RouterLink to="/vendas" class="atalho-vendas">
      <span class="material-symbols-outlined">shopping_cart_checkout</span>
      <span>Chegou um pedido? <strong>Consulte a disponibilidade em Produto e vendas</strong>: estoque + colheita prevista até a data.</span>
      <span class="material-symbols-outlined">arrow_forward</span>
    </RouterLink>

    <div class="toolbar-aba">
      <h3>Colheita prevista por semana</h3>
      <div class="filtros-linha">
        <select v-model="filtros.cultura" class="select-filtro" aria-label="Filtrar a previsão por cultura">
          <option value="">Todas as culturas</option>
          <option v-for="c in culturas" :key="c.id" :value="String(c.id)">{{ c.nome_cultura }}</option>
        </select>
        <select v-model.number="filtros.semanas" class="select-filtro" aria-label="Horizonte da previsão">
          <option v-for="n in [4, 8, 12]" :key="n" :value="n">Próximas {{ n }} semanas</option>
        </select>
      </div>
    </div>

    <p v-if="safra" class="modelo" :title="safra.modelo.motivo || ''">
      <span class="material-symbols-outlined">model_training</span>
      <span>
        <strong>{{ safra.modelo.origem_nome }}</strong>
        <template v-if="safra.modelo.origem === 'modelo'">
          treinada com {{ safra.modelo.amostras }} colheitas encerradas, considerando a cultura e a época do plantio.
          Erro médio de {{ pontos(safra.modelo.mae_modelo) }} pontos no aproveitamento (a média simples da cultura erra
          {{ pontos(safra.modelo.mae_media) }}).
        </template>
        <template v-else>· {{ safra.modelo.motivo || 'Sem colheitas encerradas ainda.' }}</template>
      </span>
    </p>

    <EstadoCarregamento v-if="carregando && !safra" compacto mensagem="Calculando a previsão..." />
    <EstadoVazio v-else-if="safra && !safra.lotes.length" compacto icone="potted_plant"
                 texto="Nenhum lote em cultivo para prever." />
    <template v-else-if="safra">
      <div class="graficos">
        <article v-for="g in graficos" :key="g.unidade" class="painel">
          <h4>{{ g.unidade === 'KG' ? 'Em quilos' : 'Em unidades' }}</h4>
          <GraficoBarras :rotulos="rotulosSemanas" :series="g.series" empilhado height="260px"
                         :titulo="`Colheita prevista por semana, ${g.unidade === 'KG' ? 'em kg' : 'em unidades'}`"
                         :rotulo-tooltip="(ctx, valor) => rotuloTooltip(g, ctx, valor)" />
        </article>
      </div>

      <div class="tabela-card">
        <table class="tabela-padrao">
          <thead>
            <tr><th>Lote</th><th>Cultura</th><th>Mesa</th><th>Colheita prevista</th><th>Previsto no lote</th><th>Já colhido</th><th>Falta colher</th></tr>
          </thead>
          <tbody>
            <tr v-for="l in safra.lotes" :key="l.lote_id">
              <td><button type="button" class="link font-mono" @click="emit('abrir', { id: l.lote_id, codigo: l.codigo })">{{ l.codigo }}</button></td>
              <td class="font-destaque">{{ l.cultura_nome }}</td>
              <td>{{ l.mesa }}</td>
              <td>
                {{ periodo(l.inicio, l.fim) }}
                <small v-if="l.inicio !== l.data_prevista_ficha" class="texto-suave">(ficha: {{ formatarDataCurta(l.data_prevista_ficha) }})</small>
              </td>
              <td>
                {{ formatarQuantidade(l.total) }} {{ rotuloUnidade(l.unidade) }}
                <small class="texto-suave">({{ formatarQuantidade(l.total_minimo) }}–{{ formatarQuantidade(l.total_maximo) }})</small>
              </td>
              <td>{{ l.colhido > 0 ? `${formatarQuantidade(l.colhido)} ${rotuloUnidade(l.unidade)}` : '—' }}</td>
              <td class="font-destaque">{{ formatarQuantidade(l.restante) }} {{ rotuloUnidade(l.unidade) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import GraficoBarras from '@/components/GraficoBarras.vue'
import loteService from '@/services/loteService'
import { formatarDataCurta, formatarQuantidade, mensagemDeErro } from '@/services/apiHelpers'
import { rotuloUnidade } from '@/config/culturas'
import { csv } from '@/services/exportarCsv'
import { useToastStore } from '@/stores/toast'

defineProps({ culturas: { type: Array, required: true } })
const emit = defineEmits(['abrir'])
const toastStore = useToastStore()

const CORES = ['#3a5a40', '#bc6c25', '#7b5ea7', '#bc4749', '#457b9d', '#a3b18a']

const filtros = reactive({ cultura: '', semanas: 8 })
const safra = ref(null)
const carregando = ref(false)

const pontos = (fracao) => formatarQuantidade((fracao || 0) * 100)
const periodo = (inicio, fim) => (inicio === fim ? formatarDataCurta(inicio) : `${formatarDataCurta(inicio)} a ${formatarDataCurta(fim)}`)

const rotulosSemanas = computed(() => (safra.value?.semanas || [])
  .map((s) => `${formatarDataCurta(s.inicio)}–${formatarDataCurta(s.fim)}`))

const graficos = computed(() => {
  if (!safra.value) return []
  return ['KG', 'UN']
    .map((unidade) => {
      const culturas = safra.value.culturas.filter((c) => c.unidade === unidade && c.total > 0)
      return {
        unidade, culturas,
        series: culturas.map((c, i) => ({
          label: c.cultura_nome, cor: CORES[(safra.value.culturas.indexOf(c)) % CORES.length] || CORES[i],
          data: c.semanas.map((s) => s.esperado),
        })),
      }
    })
    .filter((g) => g.series.length)
})

function rotuloTooltip(grafico, ctx, valor) {
  const semana = grafico.culturas[ctx.datasetIndex].semanas[ctx.dataIndex]
  const unidade = rotuloUnidade(grafico.unidade)
  return `${ctx.dataset.label}: ${formatarQuantidade(valor)} ${unidade} (${formatarQuantidade(semana.minimo)}–${formatarQuantidade(semana.maximo)})`
}

async function carregar() {
  carregando.value = true
  try {
    safra.value = await loteService.previsaoSafra({ semanas: filtros.semanas, cultura: filtros.cultura || undefined })
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível carregar a previsão de safra.'))
  } finally {
    carregando.value = false
  }
}

watch(filtros, carregar)
onMounted(carregar)
function secoesDoCsv() {
  const s = safra.value
  if (!s) return []
  const porSemana = s.culturas.flatMap((c) => c.semanas
    .map((v, i) => ({ cultura: c.cultura_nome, unidade: c.unidade, semana: s.semanas[i], ...v }))
    .filter((v) => v.esperado))
  return [
    {
      titulo: `Previsão de safra por semana (${filtros.semanas} semanas)`,
      colunas: [
        { titulo: 'Cultura', valor: (v) => v.cultura },
        { titulo: 'Semana', valor: (v) => `${csv.data(v.semana.inicio)} a ${csv.data(v.semana.fim)}` },
        { titulo: 'Esperado', valor: (v) => csv.numero(v.esperado) },
        { titulo: 'Mínimo', valor: (v) => csv.numero(v.minimo) },
        { titulo: 'Máximo', valor: (v) => csv.numero(v.maximo) },
        { titulo: 'Unidade', valor: (v) => csv.unidade(v.unidade) },
      ],
      itens: porSemana,
    },
    {
      titulo: 'Lotes da previsão',
      colunas: [
        { titulo: 'Lote', valor: (l) => l.codigo },
        { titulo: 'Cultura', valor: (l) => l.cultura_nome },
        { titulo: 'Mesa', valor: (l) => l.mesa },
        { titulo: 'Colheita de', valor: (l) => csv.data(l.inicio) },
        { titulo: 'Colheita até', valor: (l) => csv.data(l.fim) },
        { titulo: 'Data pela ficha', valor: (l) => csv.data(l.data_prevista_ficha) },
        { titulo: 'Total previsto', valor: (l) => csv.numero(l.total) },
        { titulo: 'Mínimo', valor: (l) => csv.numero(l.total_minimo) },
        { titulo: 'Máximo', valor: (l) => csv.numero(l.total_maximo) },
        { titulo: 'Já colhido', valor: (l) => csv.numero(l.colhido) },
        { titulo: 'Falta colher', valor: (l) => csv.numero(l.restante) },
        { titulo: 'Unidade', valor: (l) => csv.unidade(l.unidade) },
      ],
      itens: s.lotes,
    },
  ]
}

defineExpose({ carregar, secoesDoCsv })
</script>

<style scoped>
.previsao {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.painel {
  padding: 1rem 1.25rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}
.painel h4 {
  margin: 0 0 0.75rem;
}
.painel-topo {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.75rem;
  margin-bottom: 0.75rem;
}
.painel-topo h3 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
}
.texto-suave {
  color: var(--color-text-muted);
}
.link {
  padding: 0;
  border: none;
  background: none;
  color: var(--primary-green);
  font-weight: 600;
  cursor: pointer;
}
.link:hover {
  text-decoration: underline;
}
.toolbar-aba {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 0.5rem;
}
.toolbar-aba h3 {
  margin: 0;
}
.filtros-linha {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
.select-filtro {
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
  font-size: 0.9rem;
}
.modelo {
  display: flex;
  gap: 0.5rem;
  align-items: flex-start;
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}
.modelo .material-symbols-outlined {
  color: var(--primary-green);
  font-size: 1.2rem;
}
.graficos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
  gap: 1rem;
}

.atalho-vendas {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.85rem 1.1rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
  color: var(--color-text);
  text-decoration: none;
  font-size: 0.9rem;
}

.atalho-vendas .material-symbols-outlined {
  color: var(--primary-green);
}

.atalho-vendas .material-symbols-outlined:last-child {
  margin-left: auto;
}

.atalho-vendas:hover {
  border-color: var(--primary-green);
}
</style>
