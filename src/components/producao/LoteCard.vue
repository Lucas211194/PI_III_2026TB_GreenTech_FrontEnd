<template>
  <article class="lote-card" :style="{ '--cor': categoria.cor }">
    <header class="topo">
      <span class="icone"><span class="material-symbols-outlined">{{ categoria.icone }}</span></span>
      <div class="titulo">
        <h4><RouterLink :to="`/producao/lote/${lote.id}`" class="link-titulo">{{ lote.cultura_nome }}</RouterLink></h4>
        <small>{{ lote.codigo }} · {{ lote.mesa }}</small>
      </div>
      <span :class="['badge', status.classe]">{{ status.nome }}</span>
    </header>

    <div class="prazo" :class="prazo.classe">
      <span class="material-symbols-outlined">{{ prazo.icone }}</span>
      <div>
        <strong>{{ prazo.texto }}</strong>
        <small>colheita prevista {{ formatarData(lote.data_prevista_colheita) }}</small>
        <small v-if="textoJanela" class="janela">{{ textoJanela }}</small>
      </div>
    </div>

    <div v-if="colhido > 0" class="andamento">
      <span class="material-symbols-outlined">agriculture</span>
      Colheita em andamento: {{ formatarQuantidade(colhido) }} {{ unidade }} colhidos
    </div>

    <button v-if="lote.manejos_pendentes" type="button" :class="['manejo-pendente', { atrasado: lote.manejo_atrasado }]"
            @click="emit('manejo', lote)">
      <span class="material-symbols-outlined">compost</span>
      {{ lote.manejos_pendentes }} {{ lote.manejos_pendentes === 1 ? 'manejo para confirmar' : 'manejos para confirmar' }}
      <small v-if="lote.manejo_atrasado">· atrasado</small>
    </button>

    <div v-if="emCultivo" class="ciclo" :title="`Dia ${diaDoCiclo} de ${lote.ciclo_dias}`">
      <div class="prog-track"><div class="prog-fill" :style="{ width: `${lote.percentual_ciclo}%` }"></div></div>
      <small>{{ lote.percentual_ciclo }}% do ciclo</small>
    </div>

    <dl class="dados">
      <div><dt>Área</dt><dd>{{ formatarQuantidade(lote.area_m2) }} m²</dd></div>
      <div><dt>Plantas</dt><dd>{{ formatarQuantidade(lote.quantidade_plantas_estimada) }}</dd></div>
      <div><dt>Plantio</dt><dd>{{ formatarDataCurta(lote.data_plantio) }}</dd></div>
      <div :title="tituloEsperado">
        <dt>Esperado</dt><dd>{{ formatarQuantidade(lote.expectativa_ajustada ?? lote.expectativa_producao) }} {{ unidade }}</dd>
      </div>
    </dl>

    <p v-if="perda > 0" class="perdas" :title="`Já descontado do esperado (pela ficha: ${formatarQuantidade(lote.expectativa_producao)} ${unidade})`">
      <span class="material-symbols-outlined">trending_down</span>
      Perdas no cultivo: {{ formatarQuantidade(perda) }} {{ unidade }}
    </p>

    <footer v-if="emCultivo" class="acoes">
      <button type="button" class="btn-primary btn-pequeno" @click="emit('colher', lote)">
        <span class="material-symbols-outlined">agriculture</span> {{ colhido > 0 ? 'Continuar colheita' : 'Colher' }}
      </button>
      <button type="button" class="btn-icon" title="Manejo: confirmar ou registrar adubação" @click="emit('manejo', lote)">
        <span class="material-symbols-outlined">compost</span>
      </button>
      <button type="button" class="btn-icon" title="Abrir o lote: linha do tempo e detalhes" @click="emit('historico', lote)">
        <span class="material-symbols-outlined">history</span>
      </button>
      <button type="button" class="btn-icon btn-alerta" title="Registrar perda" @click="emit('perda', lote)">
        <span class="material-symbols-outlined">heart_broken</span>
      </button>
      <button v-if="podeCancelar && !colhido" type="button" class="btn-icon btn-danger" title="Cancelar plantio lançado por engano"
              @click="emit('cancelar', lote)">
        <span class="material-symbols-outlined">undo</span>
      </button>
    </footer>
    <footer v-else class="acoes">
      <button type="button" class="btn-icon" title="Abrir o lote: linha do tempo e detalhes" @click="emit('historico', lote)">
        <span class="material-symbols-outlined">history</span>
      </button>
    </footer>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { formatarData, formatarDataCurta, formatarQuantidade, parseNumero } from '@/services/apiHelpers'
import { STATUS_LOTE, categoriaDe, rotuloUnidade } from '@/config/culturas'

const props = defineProps({
  lote: { type: Object, required: true },
  podeCancelar: { type: Boolean, default: false },
  // Soma das colheitas parciais da ordem aberta
  colhido: { type: Number, default: 0 },
})
const emit = defineEmits(['colher', 'perda', 'historico', 'cancelar', 'manejo'])

const categoria = computed(() => categoriaDe(props.lote.categoria))
const status = computed(() => STATUS_LOTE[props.lote.status] || STATUS_LOTE.AT)
const unidade = computed(() => rotuloUnidade(props.lote.unidade_producao))
const emCultivo = computed(() => ['AT', 'PR'].includes(props.lote.status))
const perda = computed(() => parseNumero(props.lote.perda_acumulada))
const diaDoCiclo = computed(() => props.lote.ciclo_dias - props.lote.dias_restantes)

// Previsão de safra: quando o histórico indica outra data ou uma colheita que se estende por dias
const textoJanela = computed(() => {
  const p = props.lote.previsao
  if (!p || (p.inicio === props.lote.data_prevista_colheita && p.inicio === p.fim)) return ''
  return p.inicio === p.fim
    ? `pelo histórico: ${formatarDataCurta(p.inicio)}`
    : `pelo histórico: de ${formatarDataCurta(p.inicio)} a ${formatarDataCurta(p.fim)}`
})

const tituloEsperado = computed(() => {
  const p = props.lote.previsao
  const ficha = `Pela ficha técnica: ${formatarQuantidade(props.lote.expectativa_producao)} ${unidade.value}`
  return p ? `${ficha}. Faixa provável: ${formatarQuantidade(p.total_minimo)} a ${formatarQuantidade(p.total_maximo)} ${unidade.value}` : ficha
})

// O que a pessoa precisa saber primeiro: quando colher
const prazo = computed(() => {
  const dias = props.lote.dias_restantes
  if (!emCultivo.value) return { texto: status.value.nome, icone: 'task_alt', classe: 'encerrado' }
  if (dias < 0) return { texto: `Colheita atrasada ${-dias} ${dias === -1 ? 'dia' : 'dias'}`, icone: 'schedule', classe: 'atrasado' }
  if (dias === 0) return { texto: 'Colher hoje', icone: 'agriculture', classe: 'hoje' }
  return { texto: `Colhe em ${dias} ${dias === 1 ? 'dia' : 'dias'}`, icone: 'event', classe: dias <= 7 ? 'proximo' : '' }
})
</script>

<style scoped>
.lote-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-left: 4px solid var(--cor);
  border-radius: 12px;
  background: var(--color-surface);
}

.topo {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.icone {
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 10px;
  background: color-mix(in srgb, var(--cor) 15%, transparent);
  color: var(--cor);
}

.titulo {
  flex: 1;
  min-width: 0;
}

.titulo h4 {
  margin: 0;
  font-size: 1rem;
}

.titulo small,
.prazo small,
.ciclo small,
.dados dt {
  color: var(--color-text-muted);
  font-size: 0.75rem;
}

.badge {
  white-space: nowrap;
}

.prazo {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.03);
}

.prazo div {
  display: flex;
  flex-direction: column;
}

.prazo.proximo,
.prazo.hoje {
  background: rgba(188, 108, 37, 0.1);
  color: var(--accent-terracota);
}

.prazo.atrasado {
  background: rgba(211, 47, 47, 0.08);
  color: var(--color-danger);
}

.ciclo {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.ciclo .prog-track {
  flex: 1;
}

.ciclo .prog-fill {
  background: var(--cor);
}

.dados {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.4rem;
  margin: 0;
  font-size: 0.85rem;
}

.dados dd {
  margin: 0.1rem 0 0;
  font-weight: 600;
}

.andamento,
.perdas {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
}

.andamento {
  color: var(--primary-green);
}

.perdas {
  color: var(--accent-terracota);
}

.andamento .material-symbols-outlined,
.perdas .material-symbols-outlined {
  font-size: 1.05rem;
}

.acoes {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin-top: auto;
}

.acoes .btn-pequeno {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.4rem 0.85rem;
  margin-right: auto;
  font-size: 0.85rem;
}

@media (max-width: 420px) {
  .dados {
    grid-template-columns: repeat(2, 1fr);
  }
}
.manejo-pendente {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.65rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: rgba(76, 175, 80, 0.08);
  color: var(--primary-green);
  font-size: 0.85rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.manejo-pendente .material-symbols-outlined {
  font-size: 1.1rem;
}

.manejo-pendente.atrasado {
  border-color: var(--color-warning);
  background: var(--color-warning-bg);
  color: var(--color-warning);
}
.link-titulo {
  color: inherit;
  text-decoration: none;
}

.link-titulo:hover {
  color: var(--primary-green);
  text-decoration: underline;
}
</style>
