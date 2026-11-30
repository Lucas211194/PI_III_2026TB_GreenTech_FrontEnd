<template>
  <ModalFormulario titulo="Importar nota fiscal" amplo @fechar="fechar">
    <div class="ocr-content">
      <p v-if="!dadosProcessados" class="subtitulo">
        Envie o XML da NF-e (recomendado) ou o PDF do DANFE. Os itens entram no estoque como insumos.
      </p>
      <!-- ÁREA DE UPLOAD -->
      <section v-if="!dadosProcessados" class="upload-section">
        <div
          class="dropzone"
          :class="{ 'is-dragover': isDragOver, 'is-loading': carregando }"
          @dragover.prevent="isDragOver = true"
          @dragleave.prevent="isDragOver = false"
          @drop.prevent="tratarDrop"
          @click="selecionarArquivo"
        >
          <input
            ref="inputArquivoRef"
            type="file"
            :accept="acceptFormatos"
            style="display: none"
            @change="tratarSelecaoArquivo"
          />

          <div v-if="!carregando" class="dropzone-placeholder">
            <span class="material-symbols-outlined upload-icon">cloud_upload</span>
            <h3>Arraste o arquivo aqui ou clique para selecionar</h3>
            <p class="formato-info">
              {{ formatoInfoTexto }}
            </p>
          </div>

          <EstadoCarregamento v-else mensagem="Lendo a nota fiscal...">
            <span class="subtext">Identificando fornecedor, produtos e valores</span>
          </EstadoCarregamento>
        </div>
      </section>

      <!-- RESULTADO DO PROCESSAMENTO -->
      <section v-else class="resultado-section">
        <div :class="['aviso-leitura', ORIGENS[dadosNota.origem]?.classe]">
          <span class="material-symbols-outlined">{{ ORIGENS[dadosNota.origem]?.icone }}</span>
          <div>
            <strong>{{ ORIGENS[dadosNota.origem]?.titulo }}</strong>
            <ul v-if="dadosNota.avisos.length">
              <li v-for="aviso in dadosNota.avisos" :key="aviso">{{ aviso }}</li>
            </ul>
          </div>
        </div>

        <div class="card-metadados">
          <div class="meta-item">
            <span class="label">Número da NF</span>
            <input v-model="dadosNota.numero" type="text" class="input-inline" />
          </div>
          <div class="meta-item">
            <span class="label">Data de Emissão</span>
            <input v-model="dadosNota.dataEmissao" type="date" class="input-inline" />
          </div>
          <div class="meta-item">
            <span class="label">Série</span>
            <input v-model="dadosNota.serie" type="text" class="input-inline" />
          </div>
          <div class="meta-item">
            <span class="label">CNPJ do Fornecedor</span>
            <input v-model="dadosNota.cnpjFornecedor" type="text" class="input-inline" />
          </div>
          <div class="meta-item full-width">
            <span class="label">Fornecedor / Emitente</span>
            <input v-model="dadosNota.fornecedor" type="text" class="input-inline" />
          </div>
          <div v-if="dadosNota.chaveAcesso" class="meta-item full-width">
            <span class="label">Chave de Acesso</span>
            <span class="chave font-mono">{{ formatarChave(dadosNota.chaveAcesso) }}</span>
          </div>
        </div>

        <div class="tabela-itens-wrapper">
          <div class="table-header-actions">
            <h3>Itens Identificados</h3>
            <button type="button" class="btn-outline btn-pequeno" @click="adicionarItemManual">
              <span class="material-symbols-outlined">add</span> Adicionar Item
            </button>
          </div>

          <div class="rolagem-tabela">
          <table class="tabela-itens">
            <thead>
              <tr>
                <th>Descrição do Item</th>
                <th width="150">Destino</th>
                <th width="100">Qtd</th>
                <th width="80">Unidade</th>
                <th width="120">Valor Total</th>
                <th width="60">Ações</th>
              </tr>
            </thead>
            <tbody>
              <tr
              v-for="(item, index) in dadosNota.itens"
              :key="index"
              :class="{ 'item-conferir': item.conferir }"
              :title="item.conferir ? 'Quantidade × valor unitário não bate com o total: confira este item' : null"
            >
                <td>
                  <input v-model="item.descricao" type="text" class="input-tabela" />
                </td>
                <td>
                  <select v-model="item.tipo" class="select-tabela">
                    <option value="insumo">Insumo</option>
                    <option value="muda">Muda ou semente</option>
                  </select>
                </td>
                <td>
                  <input
                    v-model.number="item.quantidade"
                    type="number"
                    step="0.01"
                    class="input-tabela"
                  />
                </td>
                <td>
                  <input v-model="item.unidade" type="text" class="input-tabela" />
                </td>
                <td>
                  <input
                    v-model.number="item.valor"
                    type="number"
                    step="0.01"
                    class="input-tabela"
                  />
                </td>
                <td>
                  <button
                    type="button"
                    class="btn-icon btn-remover"
                    title="Remover Item"
                    @click="removerItem(index)"
                  >
                    <span class="material-symbols-outlined">delete</span>
                  </button>
                </td>
              </tr>
              <tr v-if="dadosNota.itens.length === 0">
                <td colspan="6" class="empty-state">
                  Nenhum item detectado. Adicione manualmente acima.
                </td>
              </tr>
            </tbody>
          </table>
          </div>
        </div>

        <div class="acoes-rodape">
          <button type="button" class="btn-outline" :disabled="salvando" @click="descartarProcessamento">
            Trocar arquivo
          </button>
          <button
            type="button"
            class="btn-primary"
            :disabled="salvando || dadosNota.itens.length === 0"
            @click="abrirConfirmacao"
          >
            <span v-if="!salvando" class="material-symbols-outlined">check_circle</span>
            <span v-else class="spinner-sm"></span>
            {{ salvando ? 'Processando Lote...' : 'Salvar no Estoque' }}
          </button>
        </div>
      </section>
    </div>

    <!-- MODAL DE CONFIRMAÇÃO DE DESTINO -->
    <ModalConfirmacao
      :ativo="exibirModalConfirmacao"
      titulo="Confirmar Entrada em Massa"
      mensagem="Os itens identificados serão inseridos no estoque como insumos (mudas e sementes entram como insumo do tipo Muda ou semente)."
      texto-confirmar="Confirmar e Gravar"
      texto-cancelar="Voltar e Revisar"
      variante="seguro"
      :processando="salvando"
      @confirmar="confirmarGravacaoEstoque"
      @cancelar="exibirModalConfirmacao = false"
    >
      <div class="resumo-confirmacao">
        <div>
          Total de Itens: <strong>{{ dadosNota.itens.length }}</strong>
        </div>
        <div>
          Valor Total: <strong>{{ formatarMoeda(calcularValorTotalNota()) }}</strong>
        </div>
      </div>
    </ModalConfirmacao>
  </ModalFormulario>
</template>

<script setup>
// Importação de NF-e (XML ou DANFE em PDF) em janela: lê, deixa revisar os itens e grava como entrada de insumos.
// Aberto pelo BotaoImportarNota (Estoque e previsão de esgotamento no painel).
import EstadoCarregamento from '@/components/EstadoCarregamento.vue'
import ModalConfirmacao from '@/components/ModalConfirmacao.vue'
import ModalFormulario from '@/components/ModalFormulario.vue'
import { ref, computed } from 'vue'
import estoqueService from '@/services/estoqueService'
import { mensagemDeErro } from '@/services/apiHelpers'
import { FEATURES } from '@/config/features'
import { useToastStore } from '@/stores/toast'

const emit = defineEmits(['fechar', 'importado'])
const toastStore = useToastStore()

const isDragOver = ref(false)
const carregando = ref(false)
const salvando = ref(false)
const dadosProcessados = ref(false)
const inputArquivoRef = ref(null)
const exibirModalConfirmacao = ref(false)

const acceptFormatos = computed(() => {
  return FEATURES.ocrImagem ? '.xml,.pdf,image/*' : '.xml,.pdf'
})

const formatoInfoTexto = computed(() => {
  return FEATURES.ocrImagem
    ? 'XML da NF-e, PDF do DANFE ou imagem (PNG, JPG)'
    : 'XML da NF-e (leitura exata) ou PDF do DANFE gerado pelo emissor'
})

// Como os dados foram lidos: define o quanto o usuário precisa revisar
const ORIGENS = {
  xml: { titulo: 'Lido do XML da NF-e: dados exatos.', icone: 'verified', classe: 'origem-exata' },
  danfe: { titulo: 'Lido do PDF (DANFE). Confira os dados antes de salvar.', icone: 'fact_check', classe: 'origem-conferir' },
  texto: { titulo: 'Layout não reconhecido: leitura aproximada. Revise todos os campos.', icone: 'warning', classe: 'origem-revisar' },
}

const notaVazia = () => ({
  origem: null,
  chaveAcesso: null,
  numero: '',
  serie: '',
  dataEmissao: '',
  fornecedor: '',
  cnpjFornecedor: '',
  valorTotal: null,
  avisos: [],
  itens: []
})

const dadosNota = ref(notaVazia())

function formatarChave(chave) {
  return chave.replace(/(\d{4})(?=\d)/g, '$1 ')
}

function selecionarArquivo() {
  if (carregando.value) return
  inputArquivoRef.value?.click()
}

function tratarDrop(e) {
  isDragOver.value = false
  const arquivos = e.dataTransfer?.files
  if (arquivos && arquivos.length > 0) {
    processarArquivo(arquivos[0])
  }
}

function tratarSelecaoArquivo(e) {
  const arquivos = e.target.files
  if (arquivos && arquivos.length > 0) {
    processarArquivo(arquivos[0])
  }
}

async function processarArquivo(arquivo) {
  if (!FEATURES.ocrImagem && !/\.(xml|pdf)$/i.test(arquivo.name)) {
    toastStore.warning('Envie o XML da NF-e ou o PDF do DANFE.')
    return
  }

  carregando.value = true

  const formData = new FormData()
  formData.append('documento', arquivo)

  try {
    const dados = await estoqueService.enviarOcrNota(formData)

    dadosNota.value = {
      ...notaVazia(),
      ...dados,
      numero: dados.numero || '',
      serie: dados.serie || '',
      dataEmissao: dados.dataEmissao || '',
      fornecedor: dados.fornecedor || '',
      cnpjFornecedor: dados.cnpjFornecedor || '',
      avisos: dados.avisos || [],
      itens: (dados.itens || []).map((item) => ({
        descricao: item.descricao || '',
        tipo: item.tipo || 'insumo',
        quantidade: item.quantidade || 1,
        unidade: item.unidade || 'UN',
        valor: item.valor || 0,
        conferir: Boolean(item.conferir)
      }))
    }

    dadosProcessados.value = true
    toastStore.success(`Nota ${dadosNota.value.numero || ''} lida: ${dadosNota.value.itens.length} item(ns).`)
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Falha ao processar a nota fiscal no servidor.'))
    dadosProcessados.value = false
  } finally {
    carregando.value = false
    if (inputArquivoRef.value) {
      inputArquivoRef.value.value = ''
    }
  }
}

function adicionarItemManual() {
  dadosNota.value.itens.push({
    descricao: '',
    tipo: 'insumo',
    quantidade: 1,
    unidade: 'UN',
    valor: 0
  })
}

function removerItem(index) {
  dadosNota.value.itens.splice(index, 1)
}

function fechar() {
  if (!salvando.value && !carregando.value) emit('fechar')
}

function descartarProcessamento() {
  dadosProcessados.value = false
  dadosNota.value = notaVazia()
}

function validarDadosNota() {
  if (!dadosNota.value.numero || !dadosNota.value.fornecedor) {
    toastStore.warning('Preencha o número da nota e o fornecedor.')
    return false
  }

  for (const item of dadosNota.value.itens) {
    if (!item.descricao.trim()) {
      toastStore.warning('Todos os itens precisam de uma descrição.')
      return false
    }
    if (item.quantidade <= 0) {
      toastStore.warning('A quantidade dos itens deve ser maior que zero.')
      return false
    }
  }

  return true
}

function abrirConfirmacao() {
  if (validarDadosNota()) {
    exibirModalConfirmacao.value = true
  }
}

function calcularValorTotalNota() {
  return dadosNota.value.itens.reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0)
}

function formatarMoeda(val) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val)
}

async function confirmarGravacaoEstoque() {
  salvando.value = true
  try {
    // Identificação da nota vai junto para o servidor barrar a mesma nota importada duas vezes
    const payload = {
      origem: dadosNota.value.origem || 'manual',
      chaveAcesso: dadosNota.value.chaveAcesso,
      numero: dadosNota.value.numero,
      serie: dadosNota.value.serie,
      cnpjFornecedor: dadosNota.value.cnpjFornecedor,
      valorTotal: dadosNota.value.valorTotal,
      dataEmissao: dadosNota.value.dataEmissao,
      fornecedor: dadosNota.value.fornecedor,
      itens: dadosNota.value.itens.map((i) => ({
        descricao: i.descricao,
        tipo: i.tipo,
        quantidade: i.quantidade,
        unidade: i.unidade,
        valor: i.valor
      }))
    }

    const resposta = await estoqueService.confirmarLoteNota(payload)
    toastStore.success(resposta?.mensagem || 'Itens gravados com sucesso no estoque!')
    exibirModalConfirmacao.value = false
    emit('importado', resposta)
    emit('fechar')
  } catch (err) {
    toastStore.error(mensagemDeErro(err, 'Erro ao gravar os itens no estoque.'))
  } finally {
    salvando.value = false
  }
}
</script>

<style scoped>
/* Remover item detectado: ícone sempre vermelho */
.btn-remover {
  color: var(--color-danger);
}

.subtitulo {
  margin: 0 0 1rem;
  font-size: 0.9rem;
  color: var(--color-text-muted);
}

.dropzone {
  border: 2px dashed var(--color-border);
  border-radius: var(--radius-lg);
  padding: 3rem 1.5rem;
  text-align: center;
  background-color: var(--color-surface);
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 240px;
}

.dropzone:hover,
.dropzone.is-dragover {
  border-color: var(--color-primary);
  background-color: rgba(var(--color-primary-rgb, 46, 125, 50), 0.04);
}

.upload-icon {
  font-size: 56px;
  color: var(--color-primary);
  margin-bottom: 1rem;
}

.formato-info {
  font-size: 0.875rem;
  color: var(--color-text-muted);
  margin-top: 0.5rem;
}

.aviso-leitura {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 1rem 1.25rem;
  margin-bottom: 1.5rem;
  border-radius: 12px;
}

.aviso-leitura ul {
  margin: 0.4rem 0 0;
  padding-left: 1.1rem;
  font-size: 0.875rem;
}

.origem-exata {
  background: var(--color-success-bg);
  color: var(--color-success);
}

.origem-conferir {
  background: var(--color-info-bg);
  color: var(--color-info);
}

.origem-revisar {
  background: var(--color-warning-bg);
  color: var(--color-warning);
}

.chave {
  font-size: 0.9rem;
  letter-spacing: 0.02em;
}

.item-conferir td {
  background: var(--color-warning-bg);
}

.card-metadados {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  background-color: var(--color-surface);
  padding: 1rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--color-border);
  margin-bottom: 1.5rem;
}

.meta-item {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.meta-item.full-width {
  grid-column: span 2;
}

.label {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  color: var(--color-text-muted);
}

.input-inline {
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: 0.95rem;
}

.tabela-itens-wrapper {
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  padding: 1rem;
  margin-bottom: 1.5rem;
}

.table-header-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.rolagem-tabela {
  overflow-x: auto;
}

.tabela-itens {
  width: 100%;
  min-width: 620px;
  border-collapse: collapse;
}

.tabela-itens th {
  text-align: left;
  padding: 0.75rem 0.5rem;
  border-bottom: 2px solid var(--color-border);
  font-size: 0.85rem;
  color: var(--color-text-muted);
}

.tabela-itens td {
  padding: 0.5rem;
  border-bottom: 1px solid var(--color-border);
}

.input-tabela,
.select-tabela {
  width: 100%;
  padding: 0.4rem 0.5rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: 0.9rem;
}

.empty-state {
  text-align: center;
  padding: 2rem;
  color: var(--color-text-muted);
}

.acoes-rodape {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.btn-pequeno {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.35rem 0.8rem;
  font-size: 0.85rem;
}

@media (max-width: 640px) {
  .card-metadados {
    grid-template-columns: 1fr;
  }

  .meta-item.full-width {
    grid-column: auto;
  }
}




.resumo-confirmacao {
  background-color: var(--color-background);
  padding: 1rem;
  border-radius: var(--radius-sm);
  margin: 1.5rem 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
</style>