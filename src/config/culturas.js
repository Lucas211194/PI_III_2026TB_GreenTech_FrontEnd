export const CATEGORIAS = {
  folhosa: { nome: 'Folhosa', cor: '#588157', icone: 'eco' },
  frutifera: { nome: 'Frutífera', cor: '#bc4749', icone: 'nutrition' },
  erva: { nome: 'Erva', cor: '#7b5ea7', icone: 'spa' },
  hortalica_fruto: { nome: 'Hortaliça de fruto', cor: '#bc6c25', icone: 'local_florist' },
  outra: { nome: 'Outra', cor: '#78909c', icone: 'potted_plant' },
}

export const OPCOES_CATEGORIA = Object.entries(CATEGORIAS).map(([valor, { nome }]) => ({ valor, nome }))

export function categoriaDe(codigo) {
  return CATEGORIAS[codigo] || CATEGORIAS.outra
}

const UNIDADES = { KG: 'kg', UN: 'un' }
export function rotuloUnidade(codigo) {
  return UNIDADES[codigo] || codigo || ''
}

export const STATUS_LOTE = {
  AT: { nome: 'Em cultivo', classe: 'badge-good' },
  PR: { nome: 'Pronto para colher', classe: 'badge-low' },
  CO: { nome: 'Colhido', classe: 'badge-neutro' },
  PE: { nome: 'Perdido', classe: 'badge-out' },
}

export const MOTIVOS_PERDA = [
  { valor: 'PRAGA', nome: 'Praga', icone: 'pest_control' },
  { valor: 'DOENCA', nome: 'Doença', icone: 'coronavirus' },
  { valor: 'CLIMA', nome: 'Clima', icone: 'thunderstorm' },
  { valor: 'MANUSEIO', nome: 'Manuseio', icone: 'back_hand' },
  { valor: 'IRRIGACAO', nome: 'Irrigação', icone: 'water_drop' },
  { valor: 'OUTRO', nome: 'Outro', icone: 'more_horiz' },
]

export const STATUS_ORDEM = {
  PENDENTE: { nome: 'Pendente', classe: 'badge-low' },
  REALIZADA: { nome: 'Realizada', classe: 'badge-good' },
  CANCELADA: { nome: 'Cancelada', classe: 'badge-neutro' },
}
