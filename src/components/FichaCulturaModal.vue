<template>
  <ModalFormulario :titulo="cultura ? `Ficha técnica: ${cultura.nome_cultura}` : 'Nova cultura'" largo @fechar="fechar">
    <nav class="tabs-nav" aria-label="Partes da ficha técnica">
      <button
        v-for="aba in ABAS"
        :key="aba.id"
        type="button"
        :class="['tab-btn', { active: abaAtiva === aba.id }]"
        @click="abaAtiva = aba.id"
      >
        <span class="material-symbols-outlined">{{ aba.icone }}</span>
        {{ aba.nome }}
        <span v-if="abaComErro(aba.id)" class="ponto-erro" title="Há campos para corrigir nesta aba"></span>
      </button>
    </nav>

    <form novalidate @submit.prevent="salvar">
      <!-- ABA 1: PARÂMETROS -->
      <section v-show="abaAtiva === 'parametros'">
        <div class="form-row">
          <div class="form-group">
            <label for="ficha-nome">Nome *</label>
            <input id="ficha-nome" v-model.trim="form.nome_cultura" type="text" placeholder="Ex.: Tomate Cereja" />
            <small v-if="erros.nome_cultura" class="erro-campo">{{ erros.nome_cultura }}</small>
          </div>
          <div class="form-group">
            <label for="ficha-categoria">Categoria *</label>
            <select id="ficha-categoria" v-model="form.categoria">
              <option v-for="op in OPCOES_CATEGORIA" :key="op.valor" :value="op.valor">{{ op.nome }}</option>
            </select>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="ficha-ciclo">Ciclo até a colheita (dias) *</label>
            <input id="ficha-ciclo" v-model.number="form.tempo_medio_colheita" type="number" min="1" step="1" />
            <small v-if="erros.tempo_medio_colheita" class="erro-campo">{{ erros.tempo_medio_colheita }}</small>
          </div>
          <div class="form-group">
            <label for="ficha-produtividade">Produtividade (kg/m² por ciclo) *</label>
            <input id="ficha-produtividade" v-model.number="form.produtividade_media_kg_m2" type="number" min="0.01" step="0.1" />
            <small v-if="erros.produtividade_media_kg_m2" class="erro-campo">{{ erros.produtividade_media_kg_m2 }}</small>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="ficha-tmin">Temperatura mínima (°C) *</label>
            <input id="ficha-tmin" v-model.number="form.temperatura_minima" type="number" step="0.5" />
          </div>
          <div class="form-group">
            <label for="ficha-tmax">Temperatura máxima (°C) *</label>
            <input id="ficha-tmax" v-model.number="form.temperatura_maxima" type="number" step="0.5" />
          </div>
        </div>
        <small v-if="erros.temperatura" class="erro-campo bloco-erro">{{ erros.temperatura }}</small>

        <div class="form-row">
          <div class="form-group">
            <label for="ficha-umin">Umidade do ar mínima (%) *</label>
            <input id="ficha-umin" v-model.number="form.umidade_minima" type="number" min="0" max="100" step="1" />
          </div>
          <div class="form-group">
            <label for="ficha-umax">Umidade do ar máxima (%) *</label>
            <input id="ficha-umax" v-model.number="form.umidade_maxima" type="number" min="0" max="100" step="1" />
          </div>
        </div>
        <small v-if="erros.umidade" class="erro-campo bloco-erro">{{ erros.umidade }}</small>

        <div class="form-row">
          <div class="form-group">
            <label for="ficha-smin">Umidade do solo mínima (%) *</label>
            <input id="ficha-smin" v-model.number="form.umidade_solo_minima" type="number" min="0" max="100" step="1" />
          </div>
          <div class="form-group">
            <label for="ficha-smax">Umidade do solo máxima (%) *</label>
            <input id="ficha-smax" v-model.number="form.umidade_solo_maxima" type="number" min="0" max="100" step="1" />
          </div>
        </div>
        <small v-if="erros.umidade_solo" class="erro-campo bloco-erro">{{ erros.umidade_solo }}</small>
        <p class="dica">
          Os alertas dos sensores usam as faixas de temperatura e umidade do ar. A irrigação usa a do solo:
          abaixo da mínima a mesa recebe água, até chegar à máxima.
        </p>

        <div class="form-row">
          <div class="form-group">
            <label for="ficha-perda">Perda esperada (%)</label>
            <input id="ficha-perda" v-model.number="form.fator_perda_padrao_pct" type="number" min="0" max="100" step="0.5" />
            <small v-if="erros.fator_perda_padrao_pct" class="erro-campo">{{ erros.fator_perda_padrao_pct }}</small>
          </div>
          <div class="form-group">
            <label for="ficha-unidade">Vendida por</label>
            <select id="ficha-unidade" v-model="form.unidade_base">
              <option value="KG">Quilo</option>
              <option value="UN">Unidade</option>
            </select>
          </div>
        </div>

        <div class="form-group">
          <label for="ficha-descricao">Descrição</label>
          <textarea id="ficha-descricao" v-model="form.descricao" rows="2" placeholder="Informações gerais da espécie"></textarea>
        </div>
        <div class="form-group">
          <label for="ficha-obs">Observações técnicas</label>
          <textarea id="ficha-obs" v-model="form.observacoes" rows="2" placeholder="Cuidados específicos da espécie"></textarea>
        </div>
      </section>

      <!-- ABA 2: ESPAÇAMENTO -->
      <section v-show="abaAtiva === 'espacamento'" class="aba-espacamento">
        <div class="espacamento-campos">
          <div class="form-group">
            <label for="ficha-esp-plantas">Entre plantas (cm) *</label>
            <input id="ficha-esp-plantas" v-model.number="form.espacamento_entre_plantas_cm" type="number" min="1" step="1" />
          </div>
          <div class="form-group">
            <label for="ficha-esp-linhas">Entre linhas (cm) *</label>
            <input id="ficha-esp-linhas" v-model.number="form.espacamento_entre_linhas_cm" type="number" min="1" step="1" />
          </div>
          <small v-if="erros.espacamento" class="erro-campo">{{ erros.espacamento }}</small>
          <div v-else class="resultado-espacamento">
            <strong>{{ formatarQuantidade(plantasPorM2) }}</strong> plantas por m²
            <small>{{ formatarQuantidade(plantasPorM2 * 10) }} plantas em 10 m² ·
              {{ formatarQuantidade(form.produtividade_media_kg_m2 * 10) }} kg esperados</small>
          </div>
        </div>

        <figure v-if="!erros.espacamento" class="metro-quadrado" :aria-label="`1 m² com ${grade.total} plantas`">
          <div class="grade" :style="{ gridTemplateColumns: `repeat(${grade.colunas}, 1fr)` }">
            <span v-for="n in grade.desenhadas" :key="n" class="planta"></span>
          </div>
          <figcaption>1 m² visto de cima{{ grade.cortada ? ' (parte do desenho)' : '' }}</figcaption>
        </figure>
      </section>

      <!-- ABA 3: INSUMOS PADRÃO -->
      <section v-show="abaAtiva === 'insumos'">
        <p class="dica">
          O plantio baixa os insumos da fase <strong>Plantio</strong> uma vez; os de <strong>Manejo</strong> são baixados
          a cada N dias enquanto o lote estiver em cultivo. Misturas baixam os componentes da receita.
        </p>

        <div v-if="form.insumos_padrao.length" class="tabela-wrapper">
          <table class="tabela-insumos">
            <thead>
              <tr><th>Insumo</th><th>Qtd. por m²</th><th>Fase</th><th>A cada</th><th></th></tr>
            </thead>
            <tbody>
              <tr v-for="(item, i) in form.insumos_padrao" :key="item.chave">
                <td>
                  <select v-model="item.insumo" :aria-label="`Insumo da linha ${i + 1}`">
                    <option :value="null" disabled>Escolha</option>
                    <option v-for="ins in insumos" :key="ins.id" :value="ins.id">{{ ins.nome }}</option>
                  </select>
                </td>
                <td>
                  <div class="campo-unidade">
                    <input v-model.number="item.quantidade_por_m2" type="number" min="0.0001" step="0.001" :aria-label="`Quantidade por m² da linha ${i + 1}`" />
                    <span>{{ unidadeDe(item.insumo) }}</span>
                  </div>
                </td>
                <td>
                  <select v-model="item.fase" class="sel-fase" :aria-label="`Fase da linha ${i + 1}`">
                    <option value="PLANTIO">Plantio</option>
                    <option value="MANUTENCAO">Manejo</option>
                  </select>
                </td>
                <td>
                  <div v-if="item.fase === 'MANUTENCAO'" class="campo-unidade">
                    <input v-model.number="item.periodicidade_dias" type="number" min="1" step="1" :aria-label="`Periodicidade da linha ${i + 1}`" />
                    <span>dias</span>
                  </div>
                  <span v-else class="texto-suave">uma vez</span>
                </td>
                <td>
                  <button type="button" class="btn-icon btn-danger" title="Remover" @click="form.insumos_padrao.splice(i, 1)">
                    <span class="material-symbols-outlined">close</span>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <small v-if="erros.insumos" class="erro-campo bloco-erro">{{ erros.insumos }}</small>

        <button type="button" class="btn-outline btn-adicionar" @click="adicionarInsumo">
          <span class="material-symbols-outlined">add</span> Adicionar insumo
        </button>

        <div v-if="form.insumos_padrao.length && !erros.insumos" class="calculadora">
          <label for="ficha-area">Consumo para</label>
          <input id="ficha-area" v-model.number="areaCalculo" type="number" min="1" step="1" />
          <span>m² em um ciclo de {{ form.tempo_medio_colheita || '?' }} dias</span>
          <ul>
            <li v-for="linha in consumo" :key="linha.chave">
              <strong>{{ linha.nome }}</strong>:
              {{ formatarQuantidade(linha.porAplicacao) }} {{ linha.unidade }}
              <template v-if="linha.aplicacoes > 1"> × {{ linha.aplicacoes }} aplicações = {{ formatarQuantidade(linha.total) }} {{ linha.unidade }}</template>
              <template v-else-if="linha.aplicacoes === 0"> (o ciclo acaba antes da primeira aplicação)</template>
              <span v-if="linha.falta > 0" class="aviso-saldo">saldo atual {{ formatarQuantidade(linha.saldo) }} {{ linha.unidade }}</span>
            </li>
          </ul>
        </div>
      </section>

      <!-- ABA 4: VENDA -->
      <section v-show="abaAtiva === 'venda'">
        <p class="dica">
          Embalagens em que a cultura é vendida. Na colheita, o total informado é convertido nelas
          (ex.: 10 kg em bandejas de 250 g = 40 bandejas) e entra assim no estoque do produto.
        </p>
        <div v-if="form.unidades_venda.length" class="tabela-wrapper">
          <table class="tabela-insumos">
            <thead><tr><th>Embalagem</th><th>Quanto vai em cada uma</th><th>Padrão</th><th></th></tr></thead>
            <tbody>
              <tr v-for="(u, i) in form.unidades_venda" :key="u.chave">
                <td><input v-model="u.nome" type="text" placeholder="Ex.: Bandeja 250 g" :aria-label="`Nome da embalagem ${i + 1}`" /></td>
                <td>
                  <div class="campo-unidade">
                    <input v-model.number="u.quantidade_base" type="number" min="0.001" step="0.001" :aria-label="`Quantidade da embalagem ${i + 1}`" />
                    <span>{{ unidadeBase }}</span>
                  </div>
                </td>
                <td class="col-padrao">
                  <input type="radio" name="embalagem-padrao" :checked="u.padrao" :aria-label="`Embalagem ${i + 1} é a padrão`" @change="marcarPadrao(u)" />
                </td>
                <td>
                  <button type="button" class="btn-icon btn-danger" title="Remover" @click="form.unidades_venda.splice(i, 1)">
                    <span class="material-symbols-outlined">close</span>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="dica">Sem embalagens: a colheita entra no estoque a granel ({{ unidadeBase }}).</p>
        <small v-if="erros.venda" class="erro-campo bloco-erro">{{ erros.venda }}</small>
        <button type="button" class="btn-outline btn-adicionar" @click="adicionarEmbalagem">
          <span class="material-symbols-outlined">add</span> Adicionar embalagem
        </button>
        <p class="dica">Embalagem já usada em colheita ou estoque, se removida, fica só no histórico.</p>
      </section>

      <div class="modal-actions">
        <button type="button" class="btn-outline" :disabled="salvando" @click="fechar">Cancelar</button>
        <button type="submit" class="btn-primary" :disabled="salvando">
          <span v-if="salvando" class="spinner-sm"></span>
          {{ salvando ? 'Salvando...' : 'Salvar ficha' }}
        </button>
      </div>
    </form>
  </ModalFormulario>
</template>

<script setup>
// Ficha técnica da cultura em abas. A ficha inteira (com os insumos padrão) vai numa requisição só.
import { computed, onMounted, ref } from 'vue'
import ModalFormulario from '@/components/ModalFormulario.vue'
import culturaService from '@/services/culturaService'
import estoqueService from '@/services/estoqueService'
import { formatarQuantidade, mensagemDeErro, parseNumero } from '@/services/apiHelpers'
import { OPCOES_CATEGORIA } from '@/config/culturas'
import { useToastStore } from '@/stores/toast'

const props = defineProps({
  // null = cadastro novo
  cultura: { type: Object, default: null },
})
const emit = defineEmits(['fechar', 'salvo'])
const toastStore = useToastStore()

const ABAS = [
  { id: 'parametros', nome: 'Parâmetros', icone: 'tune' },
  { id: 'espacamento', nome: 'Espaçamento', icone: 'grid_4x4' },
  { id: 'insumos', nome: 'Insumos padrão', icone: 'inventory_2' },
  { id: 'venda', nome: 'Venda', icone: 'sell' },
]
const CAMPOS_POR_ABA = {
  parametros: ['nome_cultura', 'tempo_medio_colheita', 'produtividade_media_kg_m2', 'temperatura', 'umidade',
    'umidade_solo', 'fator_perda_padrao_pct'],
  espacamento: ['espacamento'],
  insumos: ['insumos'],
  venda: ['venda'],
}
const MAX_PLANTAS_DESENHADAS = 120

let proximaChave = 0
const linha = (item = {}) => ({
  chave: proximaChave++,
  insumo: item.insumo ?? null,
  quantidade_por_m2: item.quantidade_por_m2 != null ? parseNumero(item.quantidade_por_m2) : null,
  fase: item.fase || 'PLANTIO',
  periodicidade_dias: item.periodicidade_dias ?? 7,
})

function formularioInicial(c) {
  const numero = (valor, padrao) => (valor != null ? parseNumero(valor) : padrao)
  return {
    nome_cultura: c?.nome_cultura || '',
    categoria: c?.categoria || 'outra',
    descricao: c?.descricao || '',
    observacoes: c?.observacoes || '',
    tempo_medio_colheita: c?.tempo_medio_colheita ?? 60,
    temperatura_minima: numero(c?.temperatura_minima, 18),
    temperatura_maxima: numero(c?.temperatura_maxima, 28),
    umidade_minima: numero(c?.umidade_minima, 55),
    umidade_maxima: numero(c?.umidade_maxima, 80),
    umidade_solo_minima: numero(c?.umidade_solo_minima, 40),
    umidade_solo_maxima: numero(c?.umidade_solo_maxima, 65),
    espacamento_entre_plantas_cm: numero(c?.espacamento_entre_plantas_cm, 25),
    espacamento_entre_linhas_cm: numero(c?.espacamento_entre_linhas_cm, 25),
    produtividade_media_kg_m2: numero(c?.produtividade_media_kg_m2, 2),
    fator_perda_padrao_pct: numero(c?.fator_perda_padrao_pct, 10),
    unidade_base: c?.unidade_base || 'KG',
    insumos_padrao: (c?.insumos_padrao || []).map(linha),
    unidades_venda: (c?.unidades_venda || []).map((u) => ({
      chave: proximaChave++, id: u.id, nome: u.nome, quantidade_base: parseNumero(u.quantidade_base), padrao: u.padrao,
    })),
  }
}

const form = ref(formularioInicial(props.cultura))
const abaAtiva = ref('parametros')
const insumos = ref([])
const salvando = ref(false)
const areaCalculo = ref(10)
const tentouSalvar = ref(false)

const positivo = (v) => typeof v === 'number' && v > 0

// Mesmas regras do backend, para avisar antes de enviar
const erros = computed(() => {
  const f = form.value
  const e = {}
  if (!f.nome_cultura) e.nome_cultura = 'Informe o nome.'
  if (!Number.isInteger(f.tempo_medio_colheita) || f.tempo_medio_colheita < 1) e.tempo_medio_colheita = 'Ciclo em dias inteiros, maior que zero.'
  if (!positivo(f.produtividade_media_kg_m2)) e.produtividade_media_kg_m2 = 'Informe quanto a cultura rende por m².'
  if (f.temperatura_minima === '' || f.temperatura_maxima === '' || !(f.temperatura_minima < f.temperatura_maxima)) {
    e.temperatura = 'A temperatura mínima precisa ser menor que a máxima.'
  }
  const umidadeValida = (v) => typeof v === 'number' && v >= 0 && v <= 100
  if (!umidadeValida(f.umidade_minima) || !umidadeValida(f.umidade_maxima) || !(f.umidade_minima < f.umidade_maxima)) {
    e.umidade = 'Umidades entre 0 e 100%, com a mínima menor que a máxima.'
  }
  if (!umidadeValida(f.umidade_solo_minima) || !umidadeValida(f.umidade_solo_maxima)
    || !(f.umidade_solo_maxima - f.umidade_solo_minima >= 5)) {
    e.umidade_solo = 'Umidade do solo entre 0 e 100%, com pelo menos 5 pontos entre a mínima e a máxima.'
  }
  if (!(f.fator_perda_padrao_pct >= 0 && f.fator_perda_padrao_pct <= 100)) e.fator_perda_padrao_pct = 'Entre 0 e 100%.'
  if (!positivo(f.espacamento_entre_plantas_cm) || !positivo(f.espacamento_entre_linhas_cm)) {
    e.espacamento = 'Os espaçamentos precisam ser maiores que zero.'
  }
  const vistos = new Set()
  for (const [i, item] of f.insumos_padrao.entries()) {
    const chave = `${item.insumo}-${item.fase}`
    if (!item.insumo) e.insumos = `Linha ${i + 1}: escolha o insumo.`
    else if (!positivo(item.quantidade_por_m2)) e.insumos = `Linha ${i + 1}: informe a quantidade por m².`
    else if (item.fase === 'MANUTENCAO' && !(Number.isInteger(item.periodicidade_dias) && item.periodicidade_dias > 0)) {
      e.insumos = `Linha ${i + 1}: informe de quantos em quantos dias o manejo se repete.`
    } else if (vistos.has(chave)) e.insumos = `Linha ${i + 1}: o mesmo insumo já aparece nessa fase.`
    if (e.insumos) break
    vistos.add(chave)
  }
  const nomes = new Set()
  for (const [i, u] of f.unidades_venda.entries()) {
    if (!u.nome?.trim()) e.venda = `Embalagem ${i + 1}: informe o nome.`
    else if (!positivo(u.quantidade_base)) e.venda = `Embalagem ${i + 1}: informe quanto vai em cada uma.`
    else if (nomes.has(u.nome.trim().toLowerCase())) e.venda = `Embalagem ${i + 1}: nome repetido.`
    if (e.venda) break
    nomes.add(u.nome.trim().toLowerCase())
  }
  return e
})

const abaComErro = (aba) => tentouSalvar.value && CAMPOS_POR_ABA[aba].some((campo) => erros.value[campo])

const plantasPorM2 = computed(() =>
  10000 / (form.value.espacamento_entre_plantas_cm * form.value.espacamento_entre_linhas_cm),
)

// Desenho de 1 m²: colunas = linhas de plantio, cada uma com as plantas espaçadas
const grade = computed(() => {
  const colunas = Math.max(1, Math.floor(100 / form.value.espacamento_entre_linhas_cm))
  const porLinha = Math.max(1, Math.floor(100 / form.value.espacamento_entre_plantas_cm))
  const total = colunas * porLinha
  // Espaçamento muito pequeno: desenha só fileiras inteiras até o limite
  const desenhadas = Math.min(total, Math.max(1, Math.floor(MAX_PLANTAS_DESENHADAS / colunas)) * colunas)
  return { colunas, total, desenhadas, cortada: desenhadas < total }
})

const insumoPorId = computed(() => Object.fromEntries(insumos.value.map((i) => [i.id, i])))
const unidadeDe = (id) => insumoPorId.value[id]?.unidade || ''

// Mesma conta do backend (cultura/services.py): manejo a cada N dias, sem contar o dia da colheita
const consumo = computed(() => form.value.insumos_padrao.map((item) => {
  const insumo = insumoPorId.value[item.insumo] || {}
  const porAplicacao = item.quantidade_por_m2 * (areaCalculo.value || 0)
  const aplicacoes = item.fase === 'PLANTIO' ? 1 : Math.floor((form.value.tempo_medio_colheita - 1) / item.periodicidade_dias)
  const total = porAplicacao * aplicacoes
  const saldo = parseNumero(insumo.quantidade_atual)
  return {
    chave: item.chave, nome: insumo.nome, unidade: insumo.unidade, porAplicacao, aplicacoes, total, saldo,
    // Mistura não tem saldo próprio; a conferência dos componentes acontece no plantio
    falta: insumo.tipo === 'MI' ? 0 : total - saldo,
  }
}))

function adicionarInsumo() {
  form.value.insumos_padrao.push(linha())
}

function adicionarEmbalagem() {
  const lista = form.value.unidades_venda
  lista.push({ chave: proximaChave++, id: null, nome: '', quantidade_base: null, padrao: !lista.length })
}

// Só uma padrão: marcar uma desmarca as outras
function marcarPadrao(alvo) {
  form.value.unidades_venda.forEach((u) => { u.padrao = u === alvo })
}

const unidadeBase = computed(() => (form.value.unidade_base === 'UN' ? 'unidades' : 'kg'))

function fechar() {
  if (!salvando.value) emit('fechar')
}

function payload() {
  const { insumos_padrao: itens, unidades_venda: embalagens, ...campos } = form.value
  return {
    ...campos,
    unidades_venda: embalagens.map(({ id, nome, quantidade_base, padrao }) => ({
      ...(id ? { id } : {}), nome: nome.trim(), quantidade_base, padrao,
    })),
    insumos_padrao: itens.map((item) => ({
      insumo: item.insumo,
      quantidade_por_m2: item.quantidade_por_m2,
      fase: item.fase,
      periodicidade_dias: item.fase === 'MANUTENCAO' ? item.periodicidade_dias : null,
    })),
  }
}

async function salvar() {
  tentouSalvar.value = true
  const abaComProblema = ABAS.find((aba) => abaComErro(aba.id))
  if (abaComProblema) {
    abaAtiva.value = abaComProblema.id
    toastStore.warning('Corrija os campos destacados antes de salvar.')
    return
  }
  salvando.value = true
  try {
    if (props.cultura) await culturaService.atualizar(props.cultura.id, payload())
    else await culturaService.criar(payload())
    toastStore.success('Ficha técnica salva.')
    emit('salvo')
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Erro ao salvar a ficha técnica.'))
  } finally {
    salvando.value = false
  }
}

onMounted(async () => {
  try {
    insumos.value = await estoqueService.listarInsumos()
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Não foi possível carregar os insumos.'))
  }
})
</script>

<style scoped>
.tabs-nav {
  margin-bottom: 1.25rem;
}

.ponto-erro {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-danger);
}

.erro-campo {
  color: var(--color-danger);
  font-size: 0.8rem;
}

.bloco-erro {
  display: block;
  margin: -0.5rem 0 1rem;
}

.dica,
.texto-suave {
  color: var(--color-text-muted);
  font-size: 0.85rem;
}

.dica {
  margin: -0.25rem 0 1rem;
}

.aba-espacamento {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}

.resultado-espacamento {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 1rem;
  border-radius: 10px;
  background: rgba(88, 129, 87, 0.08);
}

.resultado-espacamento strong {
  font-size: 1.75rem;
  color: var(--primary-green);
}

.resultado-espacamento small {
  color: var(--color-text-muted);
}

.metro-quadrado {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  align-items: center;
}

.grade {
  width: 100%;
  max-width: 260px;
  aspect-ratio: 1;
  display: grid;
  gap: 4px;
  padding: 8px;
  border: 2px dashed var(--color-border);
  border-radius: 8px;
  align-content: space-evenly;
  justify-items: center;
}

.planta {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--primary-green);
}

.metro-quadrado figcaption {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.tabela-wrapper {
  overflow-x: auto;
}

.tabela-insumos {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.85rem;
}

.tabela-insumos th {
  text-align: left;
  font-weight: 500;
  color: var(--color-text-muted);
  padding: 0 0.4rem 0.4rem;
}

.tabela-insumos td {
  padding: 0.3rem 0.4rem;
  vertical-align: middle;
}

.tabela-insumos select,
.tabela-insumos input {
  width: 100%;
  padding: 0.45rem 0.5rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 0.85rem;
}

.col-padrao {
  text-align: center;
}

.tabela-insumos .col-padrao input {
  width: auto;
}

.tabela-insumos .sel-fase {
  min-width: 7.5rem;
}

.campo-unidade {
  display: flex;
  align-items: center;
  gap: 0.3rem;
}

.campo-unidade input {
  min-width: 4.5rem;
}

.campo-unidade span {
  color: var(--color-text-muted);
  white-space: nowrap;
}

.btn-adicionar {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin: 0.75rem 0 1rem;
  padding: 0.45rem 0.9rem;
}

.calculadora {
  padding: 1rem;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.03);
  font-size: 0.85rem;
}

.calculadora input {
  width: 5rem;
  margin: 0 0.35rem;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--color-border);
  border-radius: 8px;
}

.calculadora ul {
  margin: 0.75rem 0 0;
  padding-left: 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.aviso-saldo {
  margin-left: 0.4rem;
  color: var(--color-warning);
  font-weight: 600;
}

@media (max-width: 600px) {
  .aba-espacamento {
    grid-template-columns: 1fr;
  }
}
</style>
