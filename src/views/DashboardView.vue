<template>
  <PageLayout title="Hoje" :subtitle="subtituloHoje">
    <template #header-actions>
      <BotaoExportarCsv nome="resumo-do-dia" :secoes="secoesDoCsv" :disabled="!resumo"
                        titulo="Baixar o resumo do dia (indicadores, tarefas, ocupação e alertas) em CSV" />
      <WeatherWidget />
    </template>

    <section class="dashboard-content">
      <PrimeirosPassos v-if="passosCarregados" :estado="passos" />

      <div class="kpi-grid">
        <router-link v-for="kpi in kpis" :key="kpi.rotulo" :to="kpi.link" class="sensor-card kpi-card kpi-link">
          <div class="kpi-icon" :style="{ background: kpi.fundo, color: kpi.cor }">
            <span class="material-symbols-outlined">{{ kpi.icone }}</span>
          </div>
          <div class="kpi-data">
            <h3>{{ kpi.valor }}</h3>
            <p>{{ kpi.rotulo }}<span v-if="kpi.destaque" class="kpi-destaque"> · {{ kpi.destaque }}</span></p>
            <small class="kpi-detalhe">{{ kpi.detalhe }}</small>
          </div>
        </router-link>
      </div>

      <div class="telemetry-grid">
        <div class="sensor-card">
          <h3 class="card-title">
            <span class="material-symbols-outlined" style="color: var(--primary-green);">checklist</span> Para fazer hoje
          </h3>

          <EstadoVazio v-if="!tarefas.length" compacto icone="task_alt" texto="Tudo em dia: nenhum manejo, colheita ou alerta esperando alguém." />

          <ul v-else class="tarefas">
            <li v-for="t in tarefas" :key="t.chave" :class="{ urgente: t.urgente }">
              <span class="material-symbols-outlined tarefa-icone">{{ t.icone }}</span>
              <div class="tarefa-texto">
                <strong>{{ t.titulo }}</strong>
                <small>{{ t.detalhe }}</small>
              </div>
              <router-link :to="t.rota" class="btn-outline btn-tarefa">{{ t.acao }}</router-link>
            </li>
          </ul>
        </div>

        <div class="sensor-card">
          <h3 class="card-title">
            <span class="material-symbols-outlined" style="color: #0288d1;">history</span> Atividades Recentes
          </h3>

          <EstadoVazio v-if="movimentacoesRecentes.length === 0" compacto texto="Sem movimentações recentes registradas." />

          <div v-else class="list-container">
            <div v-for="m in movimentacoesRecentes" :key="m.id" class="activity-item">

              <div class="activity-icon" :style="{ background: entrou(m) ? '#e8f5e9' : '#ffebee', color: entrou(m) ? '#2e7d32' : '#c62828' }">
                <span class="material-symbols-outlined">{{ entrou(m) ? 'arrow_downward' : 'arrow_upward' }}</span>
              </div>

              <div class="activity-details">
                <div class="activity-name">{{ m.insumo_nome }} — {{ m.tipo_nome }}</div>
                <div class="activity-date">{{ new Date(m.data_movimentacao).toLocaleString('pt-BR') }}</div>
              </div>

              <div class="activity-qty" :style="{ color: entrou(m) ? '#2e7d32' : '#c62828' }">
                {{ entrou(m) ? '+' : '' }}{{ formatarQuantidade(m.quantidade) }} {{ m.unidade }}
              </div>
            </div>
          </div>

          <div class="card-link-footer">
            <router-link :to="{ path: '/estoque', query: { aba: 'mov-insumos' } }">Ver movimentações de insumos &rarr;</router-link>
          </div>
        </div>
      </div>
      <PrevisaoEstoqueWidget :limite="3" compacto />

      <div class="sensor-card full-width-card" >
        <h3 class="card-title">
          <span class="material-symbols-outlined" style="color: var(--primary-dark);">pie_chart</span> Distribuição de Culturas por Estufa
        </h3>

        <EstadoVazio v-if="ocupacaoPorEstufa.length === 0" compacto texto="Nenhuma estufa cadastrada." />

        <div class="estufa-distribution-grid" v-else>
          <div v-for="estufa in ocupacaoPorEstufa" :key="estufa.id" class="estufa-distribution-item">
            <div class="estufa-header">
              <strong>{{ estufa.nome_setor }}</strong>
              <span class="estufa-total">
                {{ estufa.total > 0 ? formatarQuantidade(estufa.total) + ' m² em cultivo' : 'Vazia' }}
                <template v-if="estufa.disponivel > 0"> · {{ formatarQuantidade(estufa.disponivel) }} m² livres</template>
              </span>
            </div>

            <div class="stacked-bar-container" v-if="estufa.total > 0">
              <div
                v-for="divisao in estufa.divisoes"
                :key="divisao.id"
                class="stacked-bar-segment"
                :style="{ width: divisao.porcentagem + '%', backgroundColor: divisao.cor }"
                :title="`${divisao.nome}: ${formatarQuantidade(divisao.quantidade)} m² (${formatarQuantidade(divisao.porcentagem)}%)`"
              >
                <span class="segment-label" v-if="divisao.porcentagem >= 15">{{ divisao.nome }}</span>
              </div>
              <div
                v-if="estufa.disponivel > 0"
                class="stacked-bar-segment segmento-disponivel"
                :style="{ width: estufa.porcentagemDisponivel + '%' }"
                :title="`Disponível: ${formatarQuantidade(estufa.disponivel)} m² (${formatarQuantidade(estufa.porcentagemDisponivel)}%)`"
              >
                <span class="segment-label" v-if="estufa.porcentagemDisponivel >= 15">Disponível</span>
              </div>
            </div>

            <div class="stacked-bar-container empty" v-else>
              <div class="stacked-bar-segment empty-segment" style="width: 100%;">
                {{ estufa.disponivel > 0 ? 'Disponível para Plantio' : 'Sem área livre' }}
              </div>
            </div>

            <div class="distribution-legend" v-if="estufa.total > 0 || estufa.disponivel > 0">
              <div v-for="divisao in estufa.divisoes" :key="`leg-${divisao.id}`" class="legend-item">
                <span class="color-dot" :style="{ backgroundColor: divisao.cor }"></span>
                {{ divisao.nome }}: {{ formatarQuantidade(divisao.quantidade) }} m² <span class="legend-pct">({{ formatarQuantidade(divisao.porcentagem) }}%)</span>
              </div>
              <div v-if="estufa.disponivel > 0" class="legend-item">
                <span class="color-dot dot-disponivel"></span>
                Disponível: {{ formatarQuantidade(estufa.disponivel) }} m² livres para plantio
                <span class="legend-pct">({{ formatarQuantidade(estufa.porcentagemDisponivel) }}%)</span>
              </div>
            </div>
          </div>
        </div>
      </div>

    </section>
  </PageLayout>
</template>

<script setup>
import BotaoExportarCsv from '@/components/BotaoExportarCsv.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import PrimeirosPassos from '@/components/PrimeirosPassos.vue'
import culturaService from '@/services/culturaService'
import { ref, computed, onMounted } from 'vue';
import loteService from '@/services/loteService';
import estoqueService from '@/services/estoqueService';
import alertaService from '@/services/alertaService';
import { formatarQuantidade, parseNumero } from '@/services/apiHelpers';
import { csv } from '@/services/exportarCsv';
import PageLayout from '@/components/PageLayout.vue';
import WeatherWidget from '@/components/WeatherWidget.vue';
import PrevisaoEstoqueWidget from '@/components/PrevisaoEstoqueWidget.vue';

const lotes = ref([]);
const resumo = ref(null);
const capacidade = ref([]);
const estoque = ref([]);
const alertasAtivos = ref([]);

const coresCulturas = ['#4caf50', '#0288d1', '#ab47bc', '#ff9800', '#009688', '#e91e63', '#795548', '#607d8b'];

const alertasCriticos = computed(() => alertasAtivos.value.filter(a => a.gravidade === 'critico').length);

const entrou = (movimento) => parseFloat(movimento.quantidade) > 0;
const movimentacoesRecentes = computed(() => estoque.value.slice(0, 4));

function textoColheita(janela) {
  if (!janela) return '—';
  const partes = [];
  if (parseNumero(janela.KG)) partes.push(`${formatarQuantidade(janela.KG)} kg`);
  if (parseNumero(janela.UN)) partes.push(`${formatarQuantidade(janela.UN)} un`);
  return partes.join(' + ') || 'nada';
}

const kpis = computed(() => {
  const r = resumo.value;
  if (!r) return [];
  const total = parseNumero(r.area_total_m2);
  const ocupada = parseNumero(r.area_ocupada_m2);
  const pct = total ? Math.round((ocupada * 100) / total) : 0;
  return [
    { rotulo: 'Área em cultivo', icone: 'square_foot', link: '/producao', fundo: 'rgba(2, 136, 209, 0.1)', cor: '#0288d1',
      valor: `${formatarQuantidade(ocupada)} m²`,
      detalhe: `${pct}% de ${formatarQuantidade(total)} m² · ${formatarQuantidade(r.area_livre_m2)} m² livres para plantar` },
    { rotulo: 'Colheita prevista em 7 dias', icone: 'event_upcoming', link: '/producao?visao=previsao',
      fundo: 'rgba(76, 175, 80, 0.1)', cor: 'var(--primary-green)', valor: textoColheita(r.previsao_colheita['7']),
      detalhe: `30 dias: ${textoColheita(r.previsao_colheita['30'])}` },
    { rotulo: 'Prontos para colher', icone: 'agriculture', link: '/colheitas',
      fundo: r.atrasados ? 'rgba(230, 81, 0, 0.1)' : 'rgba(76, 175, 80, 0.1)', cor: r.atrasados ? '#e65100' : 'var(--primary-green)',
      valor: r.prontos_para_colher, destaque: r.atrasados ? `${r.atrasados} atrasado(s)` : '',
      detalhe: `${r.lotes_em_cultivo} lotes em cultivo` },
    { rotulo: 'Alertas ativos', icone: 'warning', link: '/alertas',
      fundo: alertasCriticos.value ? 'rgba(211, 47, 47, 0.1)' : 'rgba(76, 175, 80, 0.1)',
      cor: alertasCriticos.value ? '#c62828' : 'var(--primary-green)', valor: alertasAtivos.value.length,
      destaque: alertasCriticos.value ? `${alertasCriticos.value} crítico(s)` : '',
      detalhe: alertasAtivos.value.length ? 'clima fora da faixa das culturas' : 'tudo dentro da faixa' },
  ];
});

const corDaCultura = computed(() => {
  const nomes = [...new Set(capacidade.value.flatMap(e => e.mesas.flatMap(m => m.lotes.map(l => l.cultura))))].sort();
  return Object.fromEntries(nomes.map((nome, i) => [nome, coresCulturas[i % coresCulturas.length]]));
});

const ocupacaoPorEstufa = computed(() => capacidade.value.map(estufa => {
  const porCultura = {};
  estufa.mesas.forEach(mesa => mesa.lotes.forEach(lote => {
    porCultura[lote.cultura] = (porCultura[lote.cultura] || 0) + parseNumero(lote.area_m2);
  }));
  const total = Object.values(porCultura).reduce((soma, area) => soma + area, 0);
  const disponivel = estufa.mesas
    .filter(m => m.status_mesa !== 'manutencao')
    .reduce((soma, m) => soma + parseNumero(m.area_livre), 0);
  const base = total + disponivel;
  const porcentagem = (valor) => (base > 0 ? parseFloat(((valor / base) * 100).toFixed(1)) : 0);
  const divisoes = Object.entries(porCultura)
    .map(([nome, quantidade]) => ({ id: nome, nome, quantidade, porcentagem: porcentagem(quantidade), cor: corDaCultura.value[nome] }))
    .sort((a, b) => b.quantidade - a.quantidade);
  return { id: estufa.estufa_id, nome_setor: estufa.estufa, total, disponivel,
    porcentagemDisponivel: porcentagem(disponivel), divisoes };
}));

const tarefas = computed(() => {
  const lista = []
  for (const l of lotes.value.filter((x) => x.manejos_pendentes)) {
    lista.push({ chave: `manejo-${l.id}`, icone: 'compost', urgente: l.manejo_atrasado,
      titulo: `${l.manejos_pendentes} ${l.manejos_pendentes === 1 ? 'manejo' : 'manejos'} para confirmar · ${l.codigo}`,
      detalhe: `${l.cultura_nome} · mesa ${l.mesa}${l.manejo_atrasado ? ' · atrasado há mais de 2 dias' : ''}`,
      rota: `/producao/lote/${l.id}`, acao: 'Confirmar' })
  }
  for (const l of lotes.value.filter((x) => x.status === 'PR')) {
    const atraso = -l.dias_restantes
    lista.push({ chave: `colher-${l.id}`, icone: 'agriculture', urgente: atraso > 0,
      titulo: `Colher ${l.cultura_nome} · ${l.codigo}`,
      detalhe: atraso > 0 ? `atrasado ${atraso} ${atraso === 1 ? 'dia' : 'dias'} · mesa ${l.mesa}` : `na data hoje · mesa ${l.mesa}`,
      rota: `/producao/lote/${l.id}`, acao: 'Colher' })
  }
  if (alertasAtivos.value.length) {
    lista.push({ chave: 'alertas', icone: 'warning', urgente: alertasCriticos.value > 0,
      titulo: `${alertasAtivos.value.length} ${alertasAtivos.value.length === 1 ? 'alerta ativo' : 'alertas ativos'}`,
      detalhe: alertasCriticos.value ? `${alertasCriticos.value} crítico(s): clima fora da faixa` : 'clima fora da faixa das culturas',
      rota: '/alertas', acao: 'Ver alertas' })
  }
  return lista.sort((a, b) => Number(b.urgente) - Number(a.urgente))
})

function secoesDoCsv() {
  return [
    {
      titulo: `Resumo do dia ${csv.data(new Date())}`,
      colunas: [{ titulo: 'Indicador', valor: (k) => k.rotulo }, { titulo: 'Valor', valor: (k) => k.valor },
        { titulo: 'Detalhe', valor: (k) => [k.destaque, k.detalhe].filter(Boolean).join(' · ') }],
      itens: kpis.value,
    },
    {
      titulo: 'Tarefas',
      colunas: [{ titulo: 'Tarefa', valor: (t) => t.titulo }, { titulo: 'Detalhe', valor: (t) => t.detalhe },
        { titulo: 'Urgente', valor: (t) => csv.simNao(t.urgente) }],
      itens: tarefas.value,
    },
    {
      titulo: 'Ocupação das estufas',
      colunas: [
        { titulo: 'Estufa', valor: (e) => e.nome_setor },
        { titulo: 'Em cultivo (m²)', valor: (e) => csv.numero(e.total) },
        { titulo: 'Livre para plantar (m²)', valor: (e) => csv.numero(e.disponivel) },
        { titulo: 'Livre (%)', valor: (e) => csv.numero(e.porcentagemDisponivel, 1) },
        { titulo: 'Culturas', valor: (e) => e.divisoes.map((d) => `${d.nome} ${csv.numero(d.quantidade)} m²`).join(', ') },
      ],
      itens: ocupacaoPorEstufa.value,
    },
    {
      titulo: 'Alertas ativos',
      colunas: [
        { titulo: 'Data e hora', valor: (a) => csv.dataHora(a.dataHora) },
        { titulo: 'Mesa', valor: (a) => a.mesaIdentificacao },
        { titulo: 'Parâmetro', valor: (a) => a.parametroNome },
        { titulo: 'Valor lido', valor: (a) => a.valorLido },
        { titulo: 'Faixa esperada', valor: (a) => a.faixaEsperada },
        { titulo: 'Ação sugerida', valor: (a) => a.acaoSugerida },
      ],
      itens: alertasAtivos.value,
    },
  ]
}

const hojeTexto = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const subtituloHoje = computed(() => `${hojeTexto.charAt(0).toUpperCase()}${hojeTexto.slice(1)} · o que precisa de atenção`)

const passos = ref({})
const passosCarregados = ref(false)
async function carregarPassos() {
  const [culturas, insumos] = await Promise.all([
    culturaService.listar().catch(() => []), estoqueService.listarInsumos().catch(() => []),
  ])
  const mesasComArea = capacidade.value.some((e) => e.mesas.some((m) => parseNumero(m.area_total) > 0))
  passos.value = {
    estrutura: mesasComArea,
    culturas: culturas.length > 0,
    insumos: insumos.some((i) => parseNumero(i.quantidade_atual) > 0),
    fichas: culturas.some((c) => c.insumos_padrao?.length),
    plantio: Boolean(resumo.value?.lotes_em_cultivo) || lotes.value.length > 0,
  }
  passosCarregados.value = true
}

onMounted(async () => {
  const ouVazio = (promessa) => promessa.catch(() => []);
  try {
    [lotes.value, resumo.value, capacidade.value, estoque.value, alertasAtivos.value] = await Promise.all([
      ouVazio(loteService.listar({ status: 'AT,PR' })),
      loteService.resumo().catch(() => null),
      ouVazio(loteService.capacidade()),
      ouVazio(estoqueService.listarMovimentacoesInsumo()),
      ouVazio(alertaService.listarAtivos()),
    ]);
    carregarPassos();
  } catch (e) {
    console.error("Erro ao carregar dados do Dashboard:", e);
  }
});
</script>

<style scoped>

.dashboard-content {
  display: flex;
  flex-direction: column;
  gap: 30px;
}

.kpi-link {
  text-decoration: none;
  color: inherit;
}

.kpi-destaque {
  color: #c62828;
  font-weight: 600;
}

.btn-colher {
  color: #c62828;
  font-weight: 700;
  text-decoration: none;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 20px;
  width: 100%;
}

.telemetry-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
  gap: 25px;
  width: 100%;
}

.sensor-card {
  background: var(--glass-bg);
  backdrop-filter: blur(12px);
  border: 1px solid var(--glass-border);
  border-radius: 20px;
  padding: 25px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.03);
  transition: transform 0.3s ease;
  display: flex;
  flex-direction: column;
}

.sensor-card:hover {
  transform: translateY(-5px);
  border-color: var(--primary-green);
}

.full-width-card {
  width: 100%;
}

.kpi-card {
  flex-direction: row;
  align-items: center;
  padding: 20px;
  gap: 15px;
}

.kpi-icon {
  width: 50px;
  height: 50px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.kpi-icon span {
  font-size: 1.8rem;
}

.kpi-data h3 {
  font-size: 1.8rem;
  color: var(--primary-dark);
  margin: 0;
  line-height: 1;
}

.kpi-detalhe {
  display: block;
  margin-top: 0.2rem;
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.kpi-data p {
  color: #666;
  font-size: 0.85rem;
  margin: 5px 0 0 0;
  font-weight: 500;
}

.card-title {
  color: var(--primary-dark);
  margin-bottom: 15px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1.1rem;
}

.estufa-distribution-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 25px;
  margin-top: 10px;
}

.estufa-distribution-item {
  background: rgba(255, 255, 255, 0.4);
  border: 1px solid #eee;
  padding: 15px;
  border-radius: 12px;
}

.estufa-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.25rem 0.75rem;
  margin-bottom: 12px;
  font-size: 0.95rem;
  color: #444;
}

.estufa-total {
  font-weight: bold;
  color: #666;
  font-size: 0.85rem;
}

.stacked-bar-container {
  display: flex;
  width: 100%;
  height: 28px;
  border-radius: 6px;
  overflow: hidden;
  box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);
  margin-bottom: 12px;
}

.stacked-bar-segment {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: width 0.6s ease;
  position: relative;
  cursor: pointer;
}

.stacked-bar-segment:hover {
  filter: brightness(1.1);
}

.segment-label {
  color: white;
  font-size: 0.75rem;
  font-weight: bold;
  text-shadow: 0 1px 2px rgba(0,0,0,0.4);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding: 0 5px;
}

.empty-segment {
  background: #e0e0e0;
  color: #888;
  font-size: 0.8rem;
  font-style: italic;
}

.distribution-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 0.8rem;
  color: #555;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 5px;
}

.color-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
}

.segmento-disponivel {
  background: #ffffff;
  border: 1px dashed #bdbdbd;
  box-sizing: border-box;
}

.segmento-disponivel .segment-label {
  color: #777;
  text-shadow: none;
  font-weight: 600;
}

.dot-disponivel {
  background: #ffffff;
  border: 1px dashed #9e9e9e;
  box-sizing: border-box;
}

.legend-pct {
  color: #888;
  font-weight: 600;
}

.list-container {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.list-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.item-header {
  display: flex;
  justify-content: space-between;
  font-size: 0.9rem;
  font-weight: 700;
  color: #444;
}

.progress-track {
  width: 100%;
  height: 8px;
  background: rgba(0,0,0,0.05);
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  transition: width 0.5s ease-in-out;
}

.item-footer {
  display: flex;
  justify-content: space-between;
  font-size: 0.8rem;
  color: #777;
}

.activity-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(0,0,0,0.04);
}

.activity-icon {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.activity-icon span {
  font-size: 1.2rem;
}

.activity-details {
  flex: 1;
}

.activity-name {
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--primary-dark);
}

.activity-date {
  font-size: 0.75rem;
  color: #888;
}

.activity-qty {
  font-weight: bold;
  font-size: 1rem;
}

.card-link-footer {
  text-align: center;
  margin-top: auto;
  padding-top: 15px;
}

.card-link-footer a {
  font-size: 0.85rem;
  color: var(--primary-green);
  font-weight: 600;
  text-decoration: none;
}

@media (max-width: 768px) {

  .estufa-distribution-grid {
    grid-template-columns: 1fr;
  }

  .kpi-grid, .telemetry-grid {
    grid-template-columns: 1fr;
  }

  .item-footer {
    flex-direction: column;
    gap: 2px;
  }
}
.tarefas {
  margin: 0;
  padding: 0;
  list-style: none;
}

.tarefas li {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.7rem 0;
  border-bottom: 1px solid var(--color-border);
}

.tarefa-icone {
  color: var(--primary-green);
}

.tarefas li.urgente .tarefa-icone {
  color: var(--color-warning);
}

.tarefa-texto {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
}

.tarefa-texto small {
  color: var(--color-text-muted);
}

.btn-tarefa {
  flex-shrink: 0;
  padding: 0.35rem 0.85rem;
  font-size: 0.85rem;
  text-decoration: none;
}
</style>
