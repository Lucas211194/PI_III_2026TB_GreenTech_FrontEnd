<template>
  <article :class="['cartao-mesa', status]">
    <header>
      <div>
        <h4>Mesa {{ mesa }}</h4>
        <small>{{ avaliacao.cultura || 'Sem cultivo, faixa padrão' }}</small>
      </div>
      <span :class="['situacao', status]">
        <span class="material-symbols-outlined">{{ ICONES[status] }}</span>{{ ROTULOS[status] }}
      </span>
    </header>

    <BarraFaixa rotulo="Temperatura" unidade="°C" :minimo="0" :maximo="45" :valor="numero(leitura.temperatura)"
                :faixa="avaliacao.faixa?.temperatura" :situacao="situacaoDe('temperatura')" />
    <BarraFaixa rotulo="Umidade do ar" unidade="%" :valor="numero(leitura.umidade)"
                :faixa="avaliacao.faixa?.umidade" :situacao="situacaoDe('umidade')" />
    <BarraFaixa rotulo="Umidade do solo" unidade="%" :valor="numero(leitura.umidade_solo)"
                :faixa="avaliacao.faixa?.umidade_solo" :situacao="situacaoDe('umidade_solo')" />

    <div v-if="tendencia" class="tendencia">
      <svg viewBox="0 0 240 48" preserveAspectRatio="none" role="img"
           :aria-label="`Temperatura nas últimas 24 horas, de ${tendencia.min} a ${tendencia.max} °C`">
        <rect v-if="tendencia.faixa" x="0" :y="tendencia.faixa.y" width="240" :height="tendencia.faixa.altura" class="faixa-ideal" />
        <polyline :points="tendencia.pontos" class="linha" />
      </svg>
      <small>Temperatura nas últimas 24 h · mín. {{ tendencia.min }} °C · máx. {{ tendencia.max }} °C</small>
    </div>

    <ul class="extras">
      <li title="Gás carbônico"><span class="material-symbols-outlined">co2</span>{{ texto(leitura.co2, 0) }} ppm</li>
      <li title="pH da solução"><span class="material-symbols-outlined">science</span>pH {{ texto(leitura.ph, 1) }}</li>
      <li title="Luminosidade"><span class="material-symbols-outlined">light_mode</span>{{ texto(leitura.luminosidade, 0) }} lux</li>
      <li title="Ventilação"><span class="material-symbols-outlined">air</span>{{ texto(leitura.ventilacao, 0) }}%</li>
    </ul>

    <footer>
      <span :title="formatarDataHora(leitura.data_registro)">
        <span class="material-symbols-outlined">schedule</span>Lida {{ tempoRelativo(leitura.data_registro) }}
      </span>
      <span v-if="leitura.simulado" class="tag">simulador</span>
    </footer>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import BarraFaixa from '@/components/sensores/BarraFaixa.vue'
import { formatarDataHora, parseNumero } from '@/services/apiHelpers'
import { tempoRelativo } from '@/services/sensores'

const props = defineProps({
  mesa: { type: String, required: true },
  leitura: { type: Object, required: true },
  historico: { type: Array, default: () => [] },
})

const ROTULOS = { normal: 'Normal', atencao: 'Atenção', critico: 'Crítico' }
const ICONES = { normal: 'check_circle', atencao: 'warning', critico: 'error' }

const avaliacao = computed(() => props.leitura.avaliacao || {})
const status = computed(() => avaliacao.value.status || 'normal')

const numero = (v) => (v === null || v === undefined || v === '' ? null : parseNumero(v))

function texto(v, casas) {
  const n = numero(v)
  return n === null ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: casas })
}

function situacaoDe(parametro) {
  if (!(avaliacao.value.parametros || []).includes(parametro)) return 'ok'
  return status.value === 'critico' ? 'critico' : 'atencao'
}

const tendencia = computed(() => {
  const pontos = props.historico
    .map((l) => ({ t: new Date(l.data_registro).getTime(), v: numero(l.temperatura) }))
    .filter((p) => p.v !== null)
  if (pontos.length < 2) return null
  const faixa = avaliacao.value.faixa?.temperatura
  const valores = pontos.map((p) => p.v)
  const minimo = Math.min(...valores, faixa?.minima ?? Infinity) - 1
  const maximo = Math.max(...valores, faixa?.maxima ?? -Infinity) + 1
  const t0 = pontos[0].t
  const t1 = pontos[pontos.length - 1].t
  const y = (v) => 46 - ((v - minimo) / (maximo - minimo)) * 44
  const x = (t) => (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * 240)
  const casas = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
  return {
    pontos: pontos.map((p) => `${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' '),
    faixa: faixa ? { y: y(faixa.maxima), altura: y(faixa.minima) - y(faixa.maxima) } : null,
    min: casas(Math.min(...valores)),
    max: casas(Math.max(...valores)),
  }
})
</script>

<style scoped>
.cartao-mesa {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-left: 4px solid var(--primary-green, var(--color-primary));
  border-radius: 12px;
}

.cartao-mesa.atencao { border-left-color: var(--color-warning); }
.cartao-mesa.critico { border-left-color: var(--color-danger); }

header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
}

h4 {
  margin: 0;
}

header small,
footer,
.tendencia small {
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

.situacao {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
  background: var(--color-success-bg);
  color: var(--color-success);
}

.situacao .material-symbols-outlined {
  font-size: 1rem;
}

.situacao.atencao {
  background: var(--color-warning-bg);
  color: var(--color-warning);
}

.situacao.critico {
  background: var(--color-danger-bg);
  color: var(--color-danger);
}

.tendencia svg {
  display: block;
  width: 100%;
  height: 48px;
}

.faixa-ideal {
  fill: rgba(58, 90, 64, 0.1);
}

.linha {
  fill: none;
  stroke: var(--primary-green, var(--color-primary));
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
  stroke-linejoin: round;
}

.extras {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.82rem;
}

.extras li {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.3rem 0.5rem;
  border-radius: 8px;
  background: var(--color-bg);
}

.extras .material-symbols-outlined,
footer .material-symbols-outlined {
  font-size: 1rem;
  color: var(--color-text-muted);
}

footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: auto;
}

footer > span:first-child {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}

.tag {
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.06);
  font-size: 0.72rem;
}
</style>
