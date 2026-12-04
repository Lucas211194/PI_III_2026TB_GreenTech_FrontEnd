<template>
  <section class="produto">
    <div class="toolbar-aba">
      <h3>Produto colhido em estoque</h3>
      <label class="alternar"><input v-model="soComSaldo" type="checkbox" /> Só com saldo</label>
    </div>

    <EstadoCarregamento v-if="carregando && !saldos.length" compacto mensagem="Carregando produto colhido..." />
    <EstadoVazio v-else-if="!saldos.length" icone="shopping_basket"
                 texto="Nada em estoque. O produto entra aqui quando uma colheita é registrada.">
      <RouterLink to="/colheitas" class="btn-outline">Ir para Colheitas</RouterLink>
    </EstadoVazio>
    <div v-else class="tabela-card">
      <table class="tabela-padrao">
        <thead>
          <tr><th>Cultura</th><th>Embalagem</th><th>Em estoque</th><th>Equivale a</th><th></th></tr>
        </thead>
        <tbody>
          <tr v-for="p in saldos" :key="p.id">
            <td class="font-destaque">{{ p.cultura_nome }}</td>
            <td>{{ p.unidade_venda_nome || 'A granel' }}</td>
            <td class="font-mono">{{ formatarQuantidade(p.saldo) }}{{ p.unidade_venda_nome ? '' : ` ${rotuloUnidade(p.unidade_base)}` }}</td>
            <td class="texto-suave">{{ formatarQuantidade(p.saldo_na_unidade_base) }} {{ rotuloUnidade(p.unidade_base) }}</td>
            <td class="acoes">
              <button class="btn-outline btn-pequeno" :disabled="!(parseNumero(p.saldo) > 0)" @click="abrirSaida(p, 'SAIDA_VENDA')">
                <span class="material-symbols-outlined">sell</span>Vender
              </button>
              <button class="btn-icon btn-alerta" title="Perda pós-colheita" :disabled="!(parseNumero(p.saldo) > 0)"
                      @click="abrirSaida(p, 'SAIDA_PERDA')">
                <span class="material-symbols-outlined">delete_sweep</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="toolbar-aba historico">
      <h3>Histórico do produto</h3>
    </div>
    <div v-if="movimentos.length" class="tabela-card">
      <table class="tabela-padrao">
        <thead>
          <tr><th>Data</th><th>Produto</th><th>Tipo</th><th>Quantidade</th><th>Saldo após</th><th>Detalhe</th><th>Responsável</th><th v-if="podeGerenciar"></th></tr>
        </thead>
        <tbody>
          <tr v-for="m in movimentos" :key="m.id" :class="{ estornado: m.estornado }">
            <td>{{ formatarDataHora(m.data_hora, { ano: false }) }}</td>
            <td>{{ m.produto_nome }}</td>
            <td><span :class="['badge', classeTipo(m.tipo)]">{{ m.tipo_nome }}</span></td>
            <td class="font-mono">{{ parseNumero(m.quantidade) > 0 ? '+' : '' }}{{ formatarQuantidade(m.quantidade) }}</td>
            <td class="font-mono">{{ formatarQuantidade(m.saldo_apos) }}</td>
            <td class="col-detalhe" :title="m.justificativa">{{ m.lote_codigo ? `Colheita do ${m.lote_codigo}` : (m.justificativa || '—') }}</td>
            <td>{{ m.funcionario_nome || 'Sistema' }}</td>
            <td v-if="podeGerenciar">
              <button v-if="['SAIDA_VENDA', 'SAIDA_PERDA'].includes(m.tipo) && !m.estornado" class="btn-icon btn-alerta"
                      title="Estornar" @click="movimentoEstornar = m">
                <span class="material-symbols-outlined">undo</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <EstadoVazio v-else compacto texto="Sem movimentações do produto colhido." />

    <ModalFormulario v-if="saida" :titulo="saida.tipo === 'SAIDA_VENDA' ? 'Registrar venda' : 'Perda pós-colheita'" estreito
                     @fechar="saida = null">
      <form @submit.prevent="confirmarSaida">
        <p class="resumo">
          {{ saida.produto.cultura_nome }} · {{ saida.produto.unidade_venda_nome || 'a granel' }}:
          <strong>{{ formatarQuantidade(saida.produto.saldo) }}</strong> em estoque
        </p>
        <div class="form-group">
          <label for="saida-qtd">Quantidade *</label>
          <input id="saida-qtd" v-model.number="saida.quantidade" type="number" min="0.001" :max="parseNumero(saida.produto.saldo)"
                 :step="saida.produto.unidade_venda_nome ? 1 : 0.1" required />
        </div>
        <p v-if="saida.quantidade > 0" :class="['impacto', { negativo: saldoDepois < 0 }]">
          Saldo depois: {{ formatarQuantidade(saldoDepois) }}{{ saldoDepois < 0 ? ' (maior que o estoque: será recusado)' : '' }}
        </p>
        <div class="form-group">
          <label for="saida-just">{{ saida.tipo === 'SAIDA_VENDA' ? 'Cliente ou observação' : 'Justificativa *' }}</label>
          <input id="saida-just" v-model="saida.justificativa" type="text" :required="saida.tipo === 'SAIDA_PERDA'"
                 :placeholder="saida.tipo === 'SAIDA_VENDA' ? 'Ex.: Hortifruti Central' : 'Ex.: bandejas amassadas'" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-outline" :disabled="processando" @click="saida = null">Cancelar</button>
          <button type="submit" class="btn-primary" :disabled="processando">Confirmar</button>
        </div>
      </form>
    </ModalFormulario>

    <ModalFormulario v-if="movimentoEstornar" titulo="Estornar saída" estreito @fechar="movimentoEstornar = null">
      <form @submit.prevent="confirmarEstorno">
        <p class="resumo">{{ movimentoEstornar.tipo_nome }} de {{ formatarQuantidade(-parseNumero(movimentoEstornar.quantidade)) }} ({{ movimentoEstornar.produto_nome }}) volta ao estoque.</p>
        <div class="form-group">
          <label for="estorno-motivo">Motivo *</label>
          <input id="estorno-motivo" v-model="motivoEstorno" type="text" required placeholder="Ex.: venda lançada em duplicidade" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-outline" :disabled="processando" @click="movimentoEstornar = null">Cancelar</button>
          <button type="submit" class="btn-primary" :disabled="processando">Estornar</button>
        </div>
      </form>
    </ModalFormulario>
  </section>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import EstadoVazio from '@/components/EstadoVazio.vue'
import ModalFormulario from '@/components/ModalFormulario.vue'
import produtoService from '@/services/produtoService'
import { csv } from '@/services/exportarCsv'
import { formatarDataHora, formatarQuantidade, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { rotuloUnidade } from '@/config/culturas'
import { useToastStore } from '@/stores/toast'

defineProps({ podeGerenciar: { type: Boolean, default: false } })
const toastStore = useToastStore()

const saldos = ref([])
const movimentos = ref([])
const soComSaldo = ref(true)
const carregando = ref(false)
const processando = ref(false)
const saida = ref(null)
const movimentoEstornar = ref(null)
const motivoEstorno = ref('')

const saldoDepois = computed(() => parseNumero(saida.value?.produto.saldo) - (Number(saida.value?.quantidade) || 0))

function classeTipo(tipo) {
  return { ENTRADA_COLHEITA: 'badge-good', SAIDA_VENDA: 'badge-neutro', SAIDA_PERDA: 'badge-out' }[tipo] || 'badge-low'
}

async function carregar() {
  carregando.value = true
  try {
    ;[saldos.value, movimentos.value] = await Promise.all([
      produtoService.listarSaldos({ com_saldo: soComSaldo.value ? 1 : undefined }),
      produtoService.listarMovimentos(),
    ])
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível carregar o produto colhido.'))
  } finally {
    carregando.value = false
  }
}

watch(soComSaldo, carregar)

function secoesDoCsv() {
  return [
    {
      titulo: soComSaldo.value ? 'Produto colhido em estoque (só com saldo)' : 'Produto colhido em estoque',
      colunas: [
        { titulo: 'Cultura', valor: (p) => p.cultura_nome },
        { titulo: 'Embalagem', valor: (p) => p.unidade_venda_nome || 'A granel' },
        { titulo: 'Em estoque', valor: (p) => csv.numero(p.saldo) },
        { titulo: 'Equivale a', valor: (p) => csv.numero(p.saldo_na_unidade_base) },
        { titulo: 'Unidade base', valor: (p) => csv.unidade(p.unidade_base) },
      ],
      itens: saldos.value,
    },
    {
      titulo: 'Histórico do produto',
      colunas: [
        { titulo: 'Data e hora', valor: (m) => csv.dataHora(m.data_hora) },
        { titulo: 'Produto', valor: (m) => m.produto_nome },
        { titulo: 'Tipo', valor: (m) => m.tipo_nome },
        { titulo: 'Quantidade', valor: (m) => csv.numero(m.quantidade) },
        { titulo: 'Saldo após', valor: (m) => csv.numero(m.saldo_apos) },
        { titulo: 'Lote', valor: (m) => m.lote_codigo },
        { titulo: 'Justificativa', valor: (m) => m.justificativa },
        { titulo: 'Responsável', valor: (m) => m.funcionario_nome },
        { titulo: 'Estornado', valor: (m) => csv.simNao(m.estornado) },
      ],
      itens: movimentos.value,
    },
  ]
}

defineExpose({ secoesDoCsv })

function abrirSaida(produto, tipo) {
  saida.value = { produto, tipo, quantidade: null, justificativa: '' }
}

async function confirmarSaida() {
  processando.value = true
  try {
    await produtoService.registrarSaida({ produto: saida.value.produto.id, tipo: saida.value.tipo,
      quantidade: saida.value.quantidade, justificativa: saida.value.justificativa })
    toastStore.success(saida.value.tipo === 'SAIDA_VENDA' ? 'Venda registrada.' : 'Perda registrada.')
    saida.value = null
    await carregar()
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível registrar a saída.'))
  } finally {
    processando.value = false
  }
}

async function confirmarEstorno() {
  processando.value = true
  try {
    await produtoService.estornar(movimentoEstornar.value.id, motivoEstorno.value)
    toastStore.success('Saída estornada; o produto voltou ao estoque.')
    movimentoEstornar.value = null
    motivoEstorno.value = ''
    await carregar()
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível estornar.'))
  } finally {
    processando.value = false
  }
}

onMounted(carregar)
</script>

<style scoped>
.produto {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.toolbar-aba {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.toolbar-aba h3 {
  margin: 0;
}

.historico {
  margin-top: 0.75rem;
}

.alternar {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.9rem;
}

.texto-suave {
  color: var(--color-text-muted);
}

.acoes {
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.btn-pequeno {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.35rem 0.8rem;
  font-size: 0.85rem;
}

.btn-pequeno .material-symbols-outlined {
  font-size: 1.05rem;
}

.col-detalhe {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.estornado td {
  color: var(--color-text-muted);
  text-decoration: line-through;
}

.resumo {
  margin: 0 0 1rem;
  font-size: 0.9rem;
}

.impacto {
  margin: -0.5rem 0 1rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.impacto.negativo {
  color: var(--color-danger);
}
</style>
