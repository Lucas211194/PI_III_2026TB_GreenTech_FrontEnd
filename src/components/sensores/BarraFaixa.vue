<template>
  <div class="barra-faixa">
    <div class="topo">
      <span>{{ rotulo }}</span>
      <strong :class="classe">{{ valor === null ? '—' : `${formatar(valor)} ${unidade}` }}</strong>
    </div>
    <div class="barra" role="img" :aria-label="descricao">
      <span v-if="faixa" class="faixa" :style="estiloFaixa"></span>
      <span :class="['nivel', classe]" :style="{ width: `${posicao(valor ?? minimo)}%` }"></span>
    </div>
    <small v-if="faixa" class="faixa-texto">Ideal: {{ formatar(faixa.minima) }} a {{ formatar(faixa.maxima) }} {{ unidade }}</small>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  rotulo: { type: String, required: true },
  valor: { type: Number, default: null },
  unidade: { type: String, default: '' },
  minimo: { type: Number, default: 0 },
  maximo: { type: Number, default: 100 },
  faixa: { type: Object, default: null },
  situacao: { type: String, default: 'ok' },
})

const formatar = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })

function posicao(v) {
  const relativo = ((Number(v) - props.minimo) / (props.maximo - props.minimo)) * 100
  return Math.min(Math.max(relativo, 0), 100)
}

const classe = computed(() => (props.valor === null ? 'sem-dado' : props.situacao))

const estiloFaixa = computed(() => {
  const inicio = posicao(props.faixa.minima)
  return { left: `${inicio}%`, width: `${posicao(props.faixa.maxima) - inicio}%` }
})

const descricao = computed(() => {
  if (props.valor === null) return `${props.rotulo}: sem leitura`
  const ideal = props.faixa ? `, ideal de ${formatar(props.faixa.minima)} a ${formatar(props.faixa.maxima)}` : ''
  return `${props.rotulo}: ${formatar(props.valor)} ${props.unidade}${ideal}`
})
</script>

<style scoped>
.topo {
  display: flex;
  justify-content: space-between;
  font-size: 0.85rem;
  margin-bottom: 0.3rem;
}

.topo strong.atencao { color: var(--color-warning); }
.topo strong.critico { color: var(--color-danger); }

.barra {
  position: relative;
  height: 10px;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.06);
  overflow: hidden;
}

.faixa {
  position: absolute;
  z-index: 1;
  top: 0;
  bottom: 0;
  border-left: 2px solid var(--color-text);
  border-right: 2px solid var(--color-text);
  background: rgba(255, 255, 255, 0.25);
}

.nivel {
  position: relative;
  display: block;
  height: 100%;
  border-radius: 5px;
}

.nivel.ok { background: var(--primary-green, var(--color-primary)); }
.nivel.atencao { background: var(--color-warning); }
.nivel.critico { background: var(--color-danger); }
.nivel.sem-dado { background: transparent; }

.faixa-texto {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: var(--color-text-muted);
}
</style>
