import { reactive } from 'vue'
import alertaService from '@/services/alertaService'
import loteService from '@/services/loteService'

// Contadores de tarefas do menu e da tela Hoje (estado único, compartilhado entre os componentes)
const estado = reactive({
  manejos: { total: 0, urgente: 0 },     // manejos sugeridos esperando confirmação (urgente: atrasados)
  colheitas: { total: 0, urgente: 0 },   // lotes na data de colher (urgente: atrasados)
  alertas: { total: 0, urgente: 0 },     // alertas ativos (urgente: críticos)
  carregadoEm: null,
})

let pedido = null

async function buscar() {
  const [resumo, alertas] = await Promise.all([
    loteService.resumo().catch(() => null),
    alertaService.listarAtivos().catch(() => null),
  ])
  if (resumo) {
    estado.manejos = { total: resumo.manejos_pendentes || 0, urgente: resumo.manejos_atrasados || 0 }
    estado.colheitas = { total: resumo.prontos_para_colher || 0, urgente: resumo.atrasados || 0 }
  }
  if (alertas) {
    estado.alertas = { total: alertas.length, urgente: alertas.filter((a) => a.gravidade === 'critico').length }
  }
  estado.carregadoEm = new Date()
}

export function usePendencias() {
  /** Recarrega os contadores; chamadas simultâneas compartilham a mesma requisição */
  function atualizar() {
    if (!pedido) pedido = buscar().finally(() => { pedido = null })
    return pedido
  }
  return { pendencias: estado, atualizar }
}
