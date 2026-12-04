
export function extrairLista(payload) {
  if (!payload) return []
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload.results)) return payload.results
  if (Array.isArray(payload.resultados)) return payload.resultados
  return []
}

export function mensagemDeErro(err, fallback = 'Ocorreu um erro ao processar a requisição.') {
  if (!err) return fallback

  const data = err.response?.data

  if (data) {
    if (typeof data === 'string') {
      return data
    }

    if (data.error && typeof data.error === 'string') {
      return data.error
    }

    if (data.detail && typeof data.detail === 'string') {
      return data.detail
    }

    if (typeof data === 'object') {
      const mensagens = []
      for (const [campo, valor] of Object.entries(data)) {
        const campoFormatado = campo === 'non_field_errors' ? '' : `${campo}: `
        if (Array.isArray(valor)) {
          mensagens.push(`${campoFormatado}${valor.join(' ')}`)
        } else if (typeof valor === 'string') {
          mensagens.push(`${campoFormatado}${valor}`)
        }
      }

      if (mensagens.length > 0) {
        return mensagens.join(' | ')
      }
    }
  }

  if (err.message) {
    if (err.message === 'Network Error' || err.code === 'ERR_NETWORK') {
      return 'Não foi possível conectar ao servidor. Verifique sua conexão ou se a API está online.'
    }
    return err.message
  }

  return fallback
}

export function formatarQuantidade(valor) {
  return parseNumero(valor).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
}

export function parseNumero(valor, valorPadrao = 0) {
  if (valor === null || valor === undefined || valor === '') {
    return valorPadrao
  }
  const parsed = parseFloat(valor)
  return Number.isNaN(parsed) ? valorPadrao : parsed
}
export function dataLocal(iso) {
  if (!iso) return null
  const [ano, mes, dia] = String(iso).slice(0, 10).split('-').map(Number)
  return new Date(ano, mes - 1, dia)
}

export function diasAte(iso) {
  const data = dataLocal(iso)
  if (!data) return null
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  return Math.round((data - hoje) / 86400000)
}

export function formatarData(valor) {
  if (!valor) return '-'
  const data = /^\d{4}-\d{2}-\d{2}$/.test(String(valor)) ? dataLocal(valor) : new Date(valor)
  return Number.isNaN(data.getTime()) ? String(valor) : data.toLocaleDateString('pt-BR')
}

export function formatarDataHora(valor, { ano = true, segundos = false } = {}) {
  if (!valor) return '-'
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return String(valor)
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    ...(ano && { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
    ...(segundos && { second: '2-digit' }),
  })
}

export function formatarDataCurta(iso) {
  const data = dataLocal(iso)
  return data ? data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '—'
}

export function rotuloPorId(lista, id, campo, prefixo) {
  const item = lista.find((x) => x.id === id)
  return item ? item[campo] : `${prefixo} #${id}`
}
