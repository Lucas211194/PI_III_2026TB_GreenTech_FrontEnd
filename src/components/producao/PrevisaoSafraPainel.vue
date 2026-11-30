<template>
  <section class="previsao">
    <!-- Consulta: o cliente quer X para tal dia -->
    <article class="painel consulta">
      <header class="painel-topo">
        <h3><span class="material-symbols-outlined">shopping_cart_checkout</span>Consultar disponibilidade</h3>
        <small>Estoque do produto colhido + o que deve ser colhido até a data.</small>
      </header>
      <form class="consulta-form" @submit.prevent="consultar">
        <div class="form-group">
          <label for="disp-cultura">Cultura</label>
          <select id="disp-cultura" v-model="pedido.cultura" required>
            <option v-for="c in culturas" :key="c.id" :value="c.id">{{ c.nome_cultura }}</option>
          </select>
        </div>
        <div class="form-group">
          <label for="disp-qtd">Quantidade</label>
          <input id="disp-qtd" v-model.number="pedido.quantidade" type="number" min="0.001" step="any" required />
        </div>
        <div class="form-group">
          <label for="disp-medida">Em</label>
          <select id="disp-medida" v-model="pedido.medida">
            <option value="base">{{ unidadePedido === 'kg' ? 'quilos (kg)' : 'unidades' }}</option>
            <option v-for="e in embalagensPedido" :key="e.id" :value="e.id">{{ e.nome }}</option>
          </select>
        </div>
        <div class="form-group">
          <label for="disp-data">Para</label>
          <input id="disp-data" v-model="pedido.data" type="date" :min="hoje" required />
        </div>
        <button type="submit" class="btn-primary" :disabled="consultando || !pedido.cultura || !(pedido.quantidade > 0)">
          <span v-if="consultando" class="spinner-sm"></span>Consultar
        </button>
      </form>

      <div v-if="resposta" :class="['veredito', situacao.classe]" aria-live="polite">
        <span class="material-symbols-outlined">{{ situacao.icone }}</span>
        <div>
          <strong>{{ situacao.titulo }}</strong>
          <p>{{ textoVeredito }}</p>
        </div>
      </div>

      <template v-if="resposta">
        <dl class="numeros">
          <div><dt>Pedido</dt><dd>{{ qtd(resposta.quantidade_base) }}</dd></div>
          <div><dt>Em estoque</dt><dd>{{ qtd(resposta.em_estoque) }}</dd></div>
          <div>
            <dt>Colheita até {{ formatarDataCurta(resposta.data) }}</dt>
            <dd>{{ qtd(resposta.colheita_ate_a_data) }}
              <small v-if="resposta.colheita_ate_a_data > 0">(pessimista: {{ qtd(resposta.colheita_ate_a_data_minimo) }})</small>
            </dd>
          </div>
          <div><dt>Falta</dt><dd :class="{ falta: resposta.falta > 0 }">{{ resposta.falta > 0 ? qtd(resposta.falta) : '—' }}</dd></div>
        </dl>
        <div class="barra" role="img" :aria-label="`Estoque e colheita prevista frente ao pedido de ${qtd(resposta.quantidade_base)}`">
          <span class="seg estoque" :style="{ width: pct(resposta.em_estoque) }" title="Em estoque"></span>
          <span class="seg colheita" :style="{ width: pct(resposta.colheita_ate_a_data) }" title="Colheita prevista até a data"></span>
          <span class="marca" :style="{ left: pct(resposta.quantidade_base) }" title="Pedido"></span>
        </div>
        <ul class="legenda">
          <li><span class="ponto estoque"></span>Em estoque</li>
          <li><span class="ponto colheita"></span>Colheita prevista até a data</li>
          <li><span class="ponto marca"></span>Pedido</li>
        </ul>

        <ul v-if="resposta.lotes.length" class="lotes-consulta">
          <li v-for="l in resposta.lotes" :key="l.lote_id">
            <button type="button" class="link" @click="emit('abrir', { id: l.lote_id, codigo: l.codigo })">{{ l.codigo }}</button>
            <span>mesa {{ l.mesa }} · colheita {{ periodo(l.inicio_restante, l.fim_restante) }}</span>
            <strong>{{ l.ate_a_data > 0 ? `${qtd(l.ate_a_data)} até a data` : `${qtd(l.restante)} depois da data` }}</strong>
          </li>
        </ul>
        <p class="dica">Não desconta pedidos já combinados: o sistema ainda não reserva produto.</p>
      </template>
    </article>

    <!-- Previsão por semana -->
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
// Previsão de safra (modelo treinado com as colheitas encerradas) e a consulta "o cliente quer X para tal dia"
import { computed, onMounted, reactive, ref, watch } from 'vue'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import GraficoBarras from '@/components/GraficoBarras.vue'
import loteService from '@/services/loteService'
import { formatarData, formatarDataCurta, formatarQuantidade, mensagemDeErro } from '@/services/apiHelpers'
import { rotuloUnidade } from '@/config/culturas'
import { useToastStore } from '@/stores/toast'

const props = defineProps({ culturas: { type: Array, required: true } })
const emit = defineEmits(['abrir'])
const toastStore = useToastStore()

const CORES = ['#3a5a40', '#bc6c25', '#7b5ea7', '#bc4749', '#457b9d', '#a3b18a']
const SITUACOES = {
  EM_ESTOQUE: { titulo: 'Dá para atender agora', icone: 'inventory_2', classe: 'ok' },
  GARANTIDO: { titulo: 'Dá para atender', icone: 'check_circle', classe: 'ok' },
  PROVAVEL: { titulo: 'Provável, mas sem folga', icone: 'help', classe: 'atencao' },
  INSUFICIENTE: { titulo: 'Não dá para atender na data', icone: 'block', classe: 'nao' },
}

const hoje = new Date().toLocaleDateString('sv-SE')
const emUmaSemana = new Date(Date.now() + 7 * 864e5).toLocaleDateString('sv-SE')

const filtros = reactive({ cultura: '', semanas: 8 })
const safra = ref(null)
const carregando = ref(false)

const pedido = reactive({ cultura: null, quantidade: null, medida: 'base', data: emUmaSemana })
const resposta = ref(null)
const consultando = ref(false)

const culturaPedido = computed(() => props.culturas.find((c) => c.id === pedido.cultura) || null)
const unidadePedido = computed(() => rotuloUnidade(culturaPedido.value?.unidade_base))
const embalagensPedido = computed(() => culturaPedido.value?.unidades_venda || [])

watch(() => props.culturas, (lista) => { if (!pedido.cultura && lista.length) pedido.cultura = lista[0].id }, { immediate: true })
watch(() => pedido.cultura, () => { pedido.medida = 'base'; resposta.value = null })

const qtd = (valor) => `${formatarQuantidade(valor)} ${rotuloUnidade(resposta.value?.unidade)}`
const pontos = (fracao) => formatarQuantidade((fracao || 0) * 100)
const periodo = (inicio, fim) => (inicio === fim ? formatarDataCurta(inicio) : `${formatarDataCurta(inicio)} a ${formatarDataCurta(fim)}`)

const situacao = computed(() => SITUACOES[resposta.value?.situacao] || SITUACOES.INSUFICIENTE)

const textoVeredito = computed(() => {
  const r = resposta.value
  const data = formatarData(r.data)
  switch (r.situacao) {
    case 'EM_ESTOQUE':
      return `Há ${qtd(r.em_estoque)} em estoque, o suficiente para o pedido de ${qtd(r.quantidade_base)}.`
    case 'GARANTIDO':
      return `Até ${data}, estoque e colheita cobrem o pedido mesmo se a colheita render pouco (${qtd(r.disponivel_minimo)} no cenário pessimista).`
    case 'PROVAVEL':
      return `Até ${data} devem ter ${qtd(r.disponivel_esperado)}, mas se a colheita render pouco ficam ${qtd(r.disponivel_minimo)}.` +
        (r.data_garantida ? ` Com folga, a partir de ${formatarData(r.data_garantida)}.` : '')
    default:
      return `Até ${data} faltam ${qtd(r.falta)}.` +
        (r.data_possivel ? ` Pela previsão, dá a partir de ${formatarData(r.data_possivel)}.`
          : ' Nenhum lote em cultivo cobre esse pedido: seria preciso plantar.')
  }
})

// Barra do pedido: a escala vai até o maior entre o pedido e o disponível
const escala = computed(() => {
  const r = resposta.value
  return Math.max(r.quantidade_base, r.disponivel_esperado, 1e-9) * 1.05
})
const pct = (valor) => `${Math.min((valor / escala.value) * 100, 100)}%`

async function consultar() {
  consultando.value = true
  try {
    resposta.value = await loteService.disponibilidade({
      cultura: pedido.cultura, quantidade: pedido.quantidade, data: pedido.data,
      unidade_venda: pedido.medida === 'base' ? undefined : pedido.medida,
    })
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível consultar a disponibilidade.'))
  } finally {
    consultando.value = false
  }
}

// Semanas de segunda a domingo: "30/11–06/12"
const rotulosSemanas = computed(() => (safra.value?.semanas || [])
  .map((s) => `${formatarDataCurta(s.inicio)}–${formatarDataCurta(s.fim)}`))

// Um gráfico por unidade (kg não soma com unidade), uma série empilhada por cultura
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
defineExpose({ carregar })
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

.painel-topo small,
.dica,
.texto-suave {
  color: var(--color-text-muted);
}

.consulta-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
  gap: 0 0.75rem;
  align-items: start;
}

.consulta-form .btn-primary {
  align-self: end;
  margin-bottom: 1rem;
  justify-content: center;
}

.veredito {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 0.75rem 1rem;
  border-radius: 10px;
}

.veredito p {
  margin: 0.15rem 0 0;
  font-size: 0.9rem;
}

.veredito.ok {
  background: var(--color-success-bg);
  color: var(--color-success);
}

.veredito.atencao {
  background: var(--color-warning-bg);
  color: var(--color-warning);
}

.veredito.nao {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}

.numeros {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
  gap: 0.75rem;
  margin: 1rem 0 0.75rem;
}

.numeros div {
  display: flex;
  flex-direction: column;
}

.numeros dt {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.numeros dd {
  margin: 0;
  font-weight: 600;
}

.numeros small {
  font-weight: 400;
  color: var(--color-text-muted);
}

.numeros .falta {
  color: var(--color-danger);
}

.barra {
  position: relative;
  display: flex;
  height: 14px;
  border-radius: 7px;
  background: rgba(0, 0, 0, 0.06);
}

.seg:first-child {
  border-radius: 7px 0 0 7px;
}

.seg.estoque,
.ponto.estoque {
  background: var(--primary-green);
}

.seg.colheita,
.ponto.colheita {
  background: #a3b18a;
}

.marca {
  position: absolute;
  top: -4px;
  bottom: -4px;
  width: 3px;
  margin-left: -1.5px;
  border-radius: 2px;
  background: var(--color-text);
}

.legenda {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  margin: 0.5rem 0 0;
  padding: 0;
  list-style: none;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.legenda li {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.ponto {
  width: 10px;
  height: 10px;
  border-radius: 3px;
}

.ponto.marca {
  position: static;
  width: 3px;
  margin: 0;
}

.lotes-consulta {
  margin: 1rem 0 0;
  padding: 0;
  list-style: none;
  font-size: 0.9rem;
}

.lotes-consulta li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.75rem;
  padding: 0.4rem 0;
  border-top: 1px solid var(--color-border);
}

.lotes-consulta strong {
  margin-left: auto;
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

.dica {
  margin: 0.75rem 0 0;
  font-size: 0.8rem;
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
</style>
