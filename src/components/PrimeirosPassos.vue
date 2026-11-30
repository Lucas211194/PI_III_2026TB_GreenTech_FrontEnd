<template>
  <section v-if="visivel" class="primeiros-passos" aria-label="Primeiros passos">
    <header>
      <div>
        <h3><span class="material-symbols-outlined">flag</span>Primeiros passos</h3>
        <p>O caminho até o primeiro plantio: {{ feitos }} de {{ PASSOS.length }} concluídos.</p>
      </div>
      <button type="button" class="btn-icon" title="Esconder" aria-label="Esconder os primeiros passos" @click="esconder">
        <span class="material-symbols-outlined">close</span>
      </button>
    </header>
    <div class="barra"><span :style="{ width: `${(feitos * 100) / PASSOS.length}%` }"></span></div>

    <ol>
      <li v-for="(passo, i) in PASSOS" :key="passo.chave" :class="{ feito: estado[passo.chave], proximo: i === indiceProximo }">
        <span class="material-symbols-outlined marcador">{{ estado[passo.chave] ? 'check_circle' : 'radio_button_unchecked' }}</span>
        <div>
          <strong>{{ passo.titulo }}</strong>
          <small>{{ passo.texto }}</small>
        </div>
        <RouterLink v-if="!estado[passo.chave]" :to="passo.rota" :class="i === indiceProximo ? 'btn-primary' : 'btn-outline'">
          {{ passo.acao }}
        </RouterLink>
      </li>
    </ol>
  </section>
</template>

<script setup>
// Guia do usuário novo, na ordem do ciclo. Some quando tudo está feito (ou quando a pessoa esconde).
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

const props = defineProps({
  /** { estrutura, culturas, insumos, fichas, plantio }: true quando o passo já foi feito */
  estado: { type: Object, required: true },
})

const PASSOS = [
  { chave: 'estrutura', titulo: 'Cadastre as estufas e as mesas', texto: 'Cada mesa com a área em m²: é ela que limita o plantio.',
    rota: '/layout', acao: 'Estufas e mesas' },
  { chave: 'culturas', titulo: 'Monte a ficha das culturas', texto: 'Ciclo, espaçamento, produtividade e as faixas de clima e solo.',
    rota: '/culturas', acao: 'Culturas' },
  { chave: 'insumos', titulo: 'Dê entrada nos insumos', texto: 'Importe a nota fiscal da compra ou cadastre o saldo inicial.',
    rota: '/estoque', acao: 'Insumos' },
  { chave: 'fichas', titulo: 'Ligue os insumos às fichas', texto: 'O que cada cultura usa no plantio e no manejo, por m².',
    rota: '/culturas', acao: 'Fichas técnicas' },
  { chave: 'plantio', titulo: 'Faça o primeiro plantio', texto: 'Escolha a mesa e a área: o sistema mostra a prévia antes de baixar.',
    rota: '/producao', acao: 'Novo lote' },
]
const CHAVE = 'greentech.primeiros_passos_escondido'

const escondido = ref(false)
try {
  escondido.value = localStorage.getItem(CHAVE) === '1'
} catch {
  escondido.value = false
}

const feitos = computed(() => PASSOS.filter((p) => props.estado[p.chave]).length)
const indiceProximo = computed(() => PASSOS.findIndex((p) => !props.estado[p.chave]))
const visivel = computed(() => !escondido.value && feitos.value < PASSOS.length)

function esconder() {
  escondido.value = true
  try {
    localStorage.setItem(CHAVE, '1')
  } catch {
    // sem armazenamento: some só nesta sessão
  }
}
</script>

<style scoped>
.primeiros-passos {
  padding: 1.25rem 1.5rem;
  border: 1px solid var(--primary-green);
  border-radius: 12px;
  background: var(--color-surface);
}

header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

h3 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
}

header p {
  margin: 0.25rem 0 0;
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.barra {
  height: 6px;
  margin: 0.9rem 0 1rem;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.06);
  overflow: hidden;
}

.barra span {
  display: block;
  height: 100%;
  background: var(--primary-green);
}

ol {
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
  padding: 0.6rem 0;
  border-top: 1px solid var(--color-border);
}

li > div {
  display: flex;
  flex: 1 1 240px;
  flex-direction: column;
}

li small {
  color: var(--color-text-muted);
}

.marcador {
  color: var(--color-text-muted);
}

li.feito .marcador {
  color: var(--primary-green);
}

li.feito strong {
  color: var(--color-text-muted);
  text-decoration: line-through;
}

li.proximo .marcador {
  color: var(--primary-green);
}

li a {
  padding: 0.4rem 0.9rem;
  font-size: 0.85rem;
  text-decoration: none;
}
</style>
