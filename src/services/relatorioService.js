import apiClient from '@/services/api'
import { baixarArquivo, nomeDoArquivo } from '@/services/exportarCsv'

const TEMPO_MAXIMO_DO_RELATORIO_MS = 60000

function nomeDoCabecalho(cabecalho) {
  const nome = /filename="?([^";]+)"?/.exec(cabecalho || '')
  return nome ? nome[1] : nomeDoArquivo('relatorio-geral')
}

export const relatorioService = {
  async baixarGeral() {
    const res = await apiClient.get('/relatorios/geral/', {
      responseType: 'blob',
      timeout: TEMPO_MAXIMO_DO_RELATORIO_MS,
    })
    baixarArquivo(res.data, nomeDoCabecalho(res.headers['content-disposition']))
  },
}

export default relatorioService
