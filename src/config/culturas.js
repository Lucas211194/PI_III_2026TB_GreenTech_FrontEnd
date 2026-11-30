// Categorias de Cultura.categoria no backend: cor e ícone (Material Symbols) usados em chips, cards e gráficos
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

// Unidade de venda da cultura (unidade_base / unidade_producao no backend)
const UNIDADES = { KG: 'kg', UN: 'un' }
export function rotuloUnidade(codigo) {
  return UNIDADES[codigo] || codigo || ''
}

// Status do lote de produção: rótulo curto e classe de badge
export const STATUS_LOTE = {
  AT: { nome: 'Em cultivo', classe: 'badge-good' },
  PR: { nome: 'Pronto para colher', classe: 'badge-low' },
  CO: { nome: 'Colhido', classe: 'badge-neutro' },
  PE: { nome: 'Perdido', classe: 'badge-out' },
}
