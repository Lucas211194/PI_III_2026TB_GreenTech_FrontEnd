export function tempoRelativo(valor, agora = Date.now()) {
  const data = new Date(valor).getTime()
  if (Number.isNaN(data)) return '-'
  const minutos = Math.max(Math.round((agora - data) / 60000), 0)
  if (minutos < 1) return 'agora'
  if (minutos < 60) return `há ${minutos} min`
  const horas = Math.round(minutos / 60)
  if (horas < 48) return `há ${horas} h`
  return `há ${Math.round(horas / 24)} dias`
}
