<template>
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
          <RouterLink class="link" :to="`/producao/lote/${l.lote_id}`">{{ l.codigo }}</RouterLink>
          <span>mesa {{ l.mesa }} · colheita {{ periodo(l.inicio_restante, l.fim_restante) }}</span>
          <strong>{{ l.ate_a_data > 0 ? `${qtd(l.ate_a_data)} até a data` : `${qtd(l.restante)} depois da data` }}</strong>
        </li>
      </ul>
      <p class="dica">Não desconta pedidos já combinados: o sistema ainda não reserva produto.</p>
    </template>
  </article>
</template>

<script setup>
// "O cliente quer X para tal dia": estoque do produto colhido + colheita prevista até a data, no cenário
// esperado e no pessimista (previsão de safra). Usada em Produto e vendas.
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import loteService from '@/services/loteService'
import { formatarData, formatarDataCurta, formatarQuantidade, mensagemDeErro } from '@/services/apiHelpers'
import { rotuloUnidade } from '@/config/culturas'
import { useToastStore } from '@/stores/toast'

const props = defineProps({ culturas: { type: Array, required: true } })
const toastStore = useToastStore()

const SITUACOES = {
  EM_ESTOQUE: { titulo: 'Dá para atender agora', icone: 'inventory_2', classe: 'ok' },
  GARANTIDO: { titulo: 'Dá para atender', icone: 'check_circle', classe: 'ok' },
  PROVAVEL: { titulo: 'Provável, mas sem folga', icone: 'help', classe: 'atencao' },
  INSUFICIENTE: { titulo: 'Não dá para atender na data', icone: 'block', classe: 'nao' },
}

const hoje = new Date().toLocaleDateString('sv-SE')
const emUmaSemana = new Date(Date.now() + 7 * 864e5).toLocaleDateString('sv-SE')

const pedido = reactive({ cultura: null, quantidade: null, medida: 'base', data: emUmaSemana })
const resposta = ref(null)
const consultando = ref(false)

const culturaPedido = computed(() => props.culturas.find((c) => c.id === pedido.cultura) || null)
const unidadePedido = computed(() => rotuloUnidade(culturaPedido.value?.unidade_base))
const embalagensPedido = computed(() => culturaPedido.value?.unidades_venda || [])

watch(() => props.culturas, (lista) => { if (!pedido.cultura && lista.length) pedido.cultura = lista[0].id }, { immediate: true })
watch(() => pedido.cultura, () => { pedido.medida = 'base'; resposta.value = null })

const qtd = (valor) => `${formatarQuantidade(valor)} ${rotuloUnidade(resposta.value?.unidade)}`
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
</script>

<style scoped>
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
.ponto.estoque {
  background: var(--primary-green);
}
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
</style>
