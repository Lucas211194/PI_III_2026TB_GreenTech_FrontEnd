<template>
  <section class="calendario">
    <header class="mes">
      <button type="button" class="btn-icon" title="Mês anterior" @click="mudarMes(-1)">
        <span class="material-symbols-outlined">chevron_left</span>
      </button>
      <h3>{{ nomeDoMes }}</h3>
      <button type="button" class="btn-icon" title="Próximo mês" @click="mudarMes(1)">
        <span class="material-symbols-outlined">chevron_right</span>
      </button>
    </header>

    <div class="grade">
      <span v-for="dia in SEMANA" :key="dia" class="dia-semana">{{ dia }}</span>
      <div v-for="(celula, i) in celulas" :key="i" :class="['dia', { fora: !celula.doMes, hoje: celula.iso === hoje }]">
        <span class="numero">{{ celula.numero }}</span>
        <button
          v-for="lote in celula.lotes"
          :key="lote.id"
          type="button"
          class="evento"
          :style="{ '--cor': categoriaDe(lote.categoria).cor }"
          :title="`${lote.codigo} · ${lote.cultura_nome} · mesa ${lote.mesa}`"
          @click="emit('abrir', lote)"
        >
          {{ lote.cultura_nome }} <small>{{ lote.mesa }}</small>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
// Visão mensal das colheitas previstas; clicar num lote abre o histórico dele
import { computed, ref } from 'vue'
import { categoriaDe } from '@/config/culturas'

const props = defineProps({ lotes: { type: Array, required: true } })
const emit = defineEmits(['abrir'])

const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const hoje = new Date().toLocaleDateString('sv-SE')
const referencia = ref(new Date(new Date().getFullYear(), new Date().getMonth(), 1))

const nomeDoMes = computed(() => referencia.value.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))

function mudarMes(delta) {
  const r = referencia.value
  referencia.value = new Date(r.getFullYear(), r.getMonth() + delta, 1)
}

const lotesPorDia = computed(() => {
  const mapa = {}
  props.lotes.forEach((l) => { (mapa[l.data_prevista_colheita] ||= []).push(l) })
  return mapa
})

// Semanas completas (domingo a sábado) que cobrem o mês
const celulas = computed(() => {
  const inicio = new Date(referencia.value)
  inicio.setDate(1 - inicio.getDay())
  const fimDoMes = new Date(referencia.value.getFullYear(), referencia.value.getMonth() + 1, 0)
  const total = Math.ceil((fimDoMes.getDate() + referencia.value.getDay()) / 7) * 7
  return Array.from({ length: total }, (_, i) => {
    const dia = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i)
    const iso = dia.toLocaleDateString('sv-SE')
    return { iso, numero: dia.getDate(), doMes: dia.getMonth() === referencia.value.getMonth(), lotes: lotesPorDia.value[iso] || [] }
  })
})
</script>

<style scoped>
.calendario {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 1rem;
}

.mes {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  margin-bottom: 0.75rem;
}

.mes h3 {
  margin: 0;
  min-width: 12rem;
  text-align: center;
  text-transform: capitalize;
}

.grade {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 4px;
}

.dia-semana {
  text-align: center;
  font-size: 0.75rem;
  color: var(--color-text-muted);
  padding-bottom: 0.25rem;
}

.dia {
  min-height: 84px;
  padding: 0.3rem;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.02);
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.dia.fora {
  opacity: 0.4;
}

.dia.hoje {
  outline: 2px solid var(--primary-green);
}

.numero {
  font-size: 0.75rem;
  font-weight: 600;
}

.evento {
  display: block;
  width: 100%;
  padding: 0.15rem 0.35rem;
  border: none;
  border-left: 3px solid var(--cor);
  border-radius: 4px;
  background: color-mix(in srgb, var(--cor) 12%, transparent);
  font-size: 0.72rem;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
}

.evento small {
  color: var(--color-text-muted);
}

@media (max-width: 600px) {
  .dia {
    min-height: 56px;
  }

  .evento small {
    display: none;
  }
}
</style>
