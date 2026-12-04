<template>
  <section class="perdas">
    <div class="filtros-linha">
      <select v-model="filtros.motivo" class="select-filtro" aria-label="Filtrar por motivo">
        <option value="">Todos os motivos</option>
        <option v-for="m in MOTIVOS_PERDA" :key="m.valor" :value="m.valor">{{ m.nome }}</option>
      </select>
      <select v-model="filtros.cultura" class="select-filtro" aria-label="Filtrar por cultura">
        <option value="">Todas as culturas</option>
        <option v-for="c in culturas" :key="c.id" :value="String(c.id)">{{ c.nome_cultura }}</option>
      </select>
      <label class="campo-data">De <input v-model="filtros.inicio" type="date" aria-label="Perdas a partir de" /></label>
      <label class="campo-data">Até <input v-model="filtros.fim" type="date" aria-label="Perdas até" /></label>
    </div>

    <EstadoCarregamento v-if="carregando && !perdas.length" compacto mensagem="Carregando perdas..." />
    <EstadoVazio v-else-if="!perdas.length" compacto icone="sentiment_satisfied" texto="Nenhuma perda registrada com esses filtros." />

    <template v-else>
      <div class="graficos">
        <article v-for="g in graficos" :key="g.titulo" class="painel">
          <h4>{{ g.titulo }}</h4>
          <GraficoBarras :rotulos="g.rotulos" :series="g.series" :height="g.altura" horizontal empilhado
                         :titulo="g.titulo" :rotulo-tooltip="rotuloTooltip" />
        </article>
      </div>

      <div class="tabela-card">
        <table class="tabela-padrao">
          <thead>
            <tr><th>Data</th><th>Lote</th><th>Cultura</th><th>Motivo</th><th>Informado</th><th>Abatido do esperado</th><th>Descrição</th><th>Responsável</th></tr>
          </thead>
          <tbody>
            <tr v-for="p in perdas" :key="p.id">
              <td>{{ formatarData(p.data) }}</td>
              <td class="font-mono">{{ p.lote_codigo }}</td>
              <td class="font-destaque">{{ p.cultura_nome }}</td>
              <td>
                <span class="motivo"><span class="material-symbols-outlined">{{ iconeMotivo(p.motivo) }}</span>{{ p.motivo_nome }}</span>
              </td>
              <td>{{ formatarQuantidade(p.quantidade) }} {{ p.unidade_nome }}</td>
              <td>{{ formatarQuantidade(p.quantidade_base) }} {{ rotuloUnidade(p.unidade_lote) }}</td>
              <td class="col-desc" :title="p.descricao">{{ p.descricao || '—' }}</td>
              <td>{{ p.funcionario_nome || 'Sistema' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import GraficoBarras from '@/components/GraficoBarras.vue'
import loteService from '@/services/loteService'
import { formatarData, formatarQuantidade, mensagemDeErro } from '@/services/apiHelpers'
import { MOTIVOS_PERDA, rotuloUnidade } from '@/config/culturas'
import { csv } from '@/services/exportarCsv'
import { useToastStore } from '@/stores/toast'

defineProps({ culturas: { type: Array, required: true } })
const toastStore = useToastStore()

const SERIES = [{ unidade: 'KG', label: 'kg', cor: '#bc6c25' }, { unidade: 'UN', label: 'unidades', cor: '#588157' }]
const filtros = reactive({ motivo: '', cultura: '', inicio: '', fim: '' })
const perdas = ref([])
const resumo = ref({ por_motivo: [], por_cultura: [] })
const carregando = ref(false)

const iconeMotivo = (valor) => MOTIVOS_PERDA.find((m) => m.valor === valor)?.icone || 'help'

function montarGrafico(titulo, linhas) {
  const rotulos = [...new Set(linhas.map((l) => l.nome))]
  const series = SERIES
    .filter((s) => linhas.some((l) => l.unidade === s.unidade))
    .map((s) => ({ label: s.label, cor: s.cor,
      data: rotulos.map((r) => Number(linhas.find((l) => l.nome === r && l.unidade === s.unidade)?.total || 0)) }))
  return { titulo, rotulos, series, altura: `${Math.max(140, rotulos.length * 38 + 50)}px` }
}

const graficos = computed(() => [
  montarGrafico('Perdas por motivo', resumo.value.por_motivo),
  montarGrafico('Perdas por cultura', resumo.value.por_cultura),
])

const rotuloTooltip = (ctx, valor) => `${formatarQuantidade(valor)} ${ctx.dataset.label}`

async function carregar() {
  carregando.value = true
  try {
    const params = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v))
    ;[perdas.value, resumo.value] = await Promise.all([loteService.listarPerdas(params), loteService.resumoPerdas(params)])
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível carregar as perdas.'))
  } finally {
    carregando.value = false
  }
}

watch(filtros, carregar)
onMounted(carregar)
function secoesDoCsv() {
  const resumoPor = (titulo, linhas) => ({
    titulo,
    colunas: [
      { titulo: titulo.replace('Total por ', '').replace(/^./, (l) => l.toUpperCase()), valor: (l) => l.nome },
      { titulo: 'Total perdido', valor: (l) => csv.numero(l.total) },
      { titulo: 'Unidade', valor: (l) => csv.unidade(l.unidade) },
      { titulo: 'Registros', valor: (l) => l.registros },
    ],
    itens: linhas,
  })
  return [
    {
      titulo: 'Perdas no cultivo',
      colunas: [
        { titulo: 'Data', valor: (p) => csv.data(p.data) },
        { titulo: 'Lote', valor: (p) => p.lote_codigo },
        { titulo: 'Cultura', valor: (p) => p.cultura_nome },
        { titulo: 'Mesa', valor: (p) => p.mesa },
        { titulo: 'Motivo', valor: (p) => p.motivo_nome },
        { titulo: 'Quantidade', valor: (p) => csv.numero(p.quantidade_base) },
        { titulo: 'Unidade', valor: (p) => csv.unidade(p.unidade_lote) },
        { titulo: 'Descrição', valor: (p) => p.descricao },
        { titulo: 'Responsável', valor: (p) => p.funcionario_nome },
      ],
      itens: perdas.value,
    },
    resumoPor('Total por motivo', resumo.value.por_motivo),
    resumoPor('Total por cultura', resumo.value.por_cultura),
  ]
}

defineExpose({ carregar, secoesDoCsv })
</script>

<style scoped>
.perdas {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.filtros-linha {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
}

.select-filtro,
.campo-data input {
  padding: 0.55rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-surface);
  font-size: 0.9rem;
}

.campo-data {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.graficos {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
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

.motivo {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.motivo .material-symbols-outlined {
  font-size: 1.05rem;
  color: var(--accent-terracota);
}

.col-desc {
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
