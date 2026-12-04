import { dataLocal, parseNumero } from '@/services/apiHelpers'
import { rotuloUnidade } from '@/config/culturas'

const SEPARADOR = ';'
const BOM = '﻿'

export const csv = {
  numero(valor, casas = 3) {
    if (valor === null || valor === undefined || valor === '') return ''
    return parseNumero(valor).toLocaleString('pt-BR', { maximumFractionDigits: casas, useGrouping: false })
  },
  percentual(fracao, casas = 1) {
    if (fracao === null || fracao === undefined || fracao === '') return ''
    return csv.numero(parseNumero(fracao) * 100, casas)
  },
  data(valor) {
    if (!valor) return ''
    const data = /^\d{4}-\d{2}-\d{2}$/.test(String(valor)) ? dataLocal(valor) : new Date(valor)
    return Number.isNaN(data.getTime()) ? String(valor) : data.toLocaleDateString('pt-BR')
  },
  dataHora(valor) {
    if (!valor) return ''
    const data = new Date(valor)
    if (Number.isNaN(data.getTime())) return String(valor)
    const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    return `${data.toLocaleDateString('pt-BR')} ${hora}`
  },
  faixa(minimo, maximo) {
    if (minimo === null || minimo === undefined || minimo === '') return ''
    return `${csv.numero(minimo)} a ${csv.numero(maximo)}`
  },
  simNao(valor) {
    return valor ? 'Sim' : 'Não'
  },
  unidade(codigo) {
    return rotuloUnidade(codigo)
  },
}

function celula(valor) {
  const texto = valor === null || valor === undefined ? '' : String(valor)
  return /[";\n\r]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto
}

function linha(valores) {
  return valores.map(celula).join(SEPARADOR)
}

export function montarCsv(secoes) {
  const blocos = secoes.map(({ titulo, colunas, itens }) => {
    const linhas = []
    if (titulo) linhas.push(linha([titulo]))
    linhas.push(linha(colunas.map((c) => c.titulo)))
    if (itens.length) {
      itens.forEach((item) => linhas.push(linha(colunas.map((c) => c.valor(item)))))
    } else {
      linhas.push(linha(['Sem registros']))
    }
    return linhas.join('\r\n')
  })
  return BOM + blocos.join('\r\n\r\n') + '\r\n'
}

export function nomeDoArquivo(nome) {
  const hoje = new Date()
  const dia = [hoje.getFullYear(), String(hoje.getMonth() + 1).padStart(2, '0'), String(hoje.getDate()).padStart(2, '0')]
  return `greentech-${nome}-${dia.join('-')}.csv`
}

export function baixarArquivo(conteudo, arquivo) {
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = arquivo
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function exportarCsv(nome, secoes) {
  const total = secoes.reduce((soma, secao) => soma + secao.itens.length, 0)
  if (total) baixarArquivo(montarCsv(secoes), nomeDoArquivo(nome))
  return total
}
