<template>
  <div class="grafico-tendencia" :style="{ height }">
    <Line :data="dados" :options="opcoes" :plugins="[faixaIdeal]" :aria-label="titulo" role="img" />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { Line } from 'vue-chartjs'
import { Chart, Legend, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js'

Chart.register(LinearScale, LineElement, PointElement, Legend, Tooltip)

const props = defineProps({
  series: { type: Array, required: true },
  faixa: { type: Object, default: null },
  unidade: { type: String, default: '' },
  titulo: { type: String, default: '' },
  height: { type: String, default: '300px' },
})

const numero = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })

function dataHora(ms) {
  const data = new Date(ms)
  const dia = data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `${dia} ${hora}`
}

const faixaIdeal = {
  id: 'faixaIdeal',
  beforeDatasetsDraw(chart, _args, opcoes) {
    if (!opcoes?.faixa) return
    const { ctx, chartArea, scales } = chart
    const y0 = scales.y.getPixelForValue(opcoes.faixa.maxima)
    const y1 = scales.y.getPixelForValue(opcoes.faixa.minima)
    const inicio = Math.max(Math.min(y0, y1), chartArea.top)
    const fim = Math.min(Math.max(y0, y1), chartArea.bottom)
    if (fim <= inicio) return
    ctx.save()
    ctx.fillStyle = 'rgba(58, 90, 64, 0.1)'
    ctx.fillRect(chartArea.left, inicio, chartArea.right - chartArea.left, fim - inicio)
    ctx.restore()
  },
}

const dados = computed(() => ({
  datasets: props.series.map(({ label, cor, pontos }) => ({
    label,
    data: pontos,
    borderColor: cor,
    backgroundColor: cor,
    borderWidth: 2,
    pointRadius: 0,
    pointHoverRadius: 4,
    tension: 0.3,
  })),
}))

const opcoes = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  interaction: { mode: 'nearest', axis: 'x', intersect: false },
  plugins: {
    faixaIdeal: { faixa: props.faixa },
    legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } },
    tooltip: {
      callbacks: {
        title: (itens) => (itens.length ? dataHora(itens[0].parsed.x) : ''),
        label: (ctx) => `${ctx.dataset.label}: ${numero(ctx.parsed.y)} ${props.unidade}`.trim(),
      },
    },
  },
  scales: {
    x: {
      type: 'linear',
      ticks: { maxTicksLimit: 7, callback: (v) => dataHora(v) },
      grid: { display: false },
    },
    y: {
      suggestedMin: props.faixa ? props.faixa.minima - 2 : undefined,
      suggestedMax: props.faixa ? props.faixa.maxima + 2 : undefined,
      ticks: { callback: (v) => `${numero(v)} ${props.unidade}`.trim() },
      grid: { color: 'rgba(0, 0, 0, 0.05)' },
    },
  },
}))
</script>

<style scoped>
.grafico-tendencia {
  position: relative;
  width: 100%;
}
</style>
