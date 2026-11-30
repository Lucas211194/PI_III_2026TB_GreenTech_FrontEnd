// Menu na ordem do ciclo: estruturar e cadastrar → cultivar e colher → estocar e vender → acompanhar → gerir.
// `pendencia` liga o item ao contador de tarefas (composables/usePendencias.js).
export const SECOES_MENU = [
  {
    titulo: null,
    itens: [{ rota: '/dashboard', nome: 'Hoje', icone: 'today' }],
  },
  {
    titulo: 'Planejamento',
    itens: [
      { rota: '/layout', nome: 'Estufas e mesas', icone: 'warehouse' },
      { rota: '/culturas', nome: 'Culturas', icone: 'potted_plant' },
    ],
  },
  {
    titulo: 'Cultivo',
    itens: [
      { rota: '/producao', nome: 'Produção', icone: 'yard', pendencia: 'manejos' },
      { rota: '/colheitas', nome: 'Colheitas', icone: 'agriculture', pendencia: 'colheitas' },
    ],
  },
  {
    titulo: 'Estoque e vendas',
    itens: [
      { rota: '/estoque', nome: 'Insumos', icone: 'inventory_2' },
      { rota: '/vendas', nome: 'Produto e vendas', icone: 'storefront' },
    ],
  },
  {
    titulo: 'Monitoramento',
    itens: [
      { rota: '/sensores', nome: 'Sensores', icone: 'sensors' },
      { rota: '/alertas', nome: 'Alertas', icone: 'warning', pendencia: 'alertas' },
      { rota: '/irrigacao', nome: 'Irrigação', icone: 'water_drop' },
    ],
  },
  {
    titulo: 'Gestão',
    itens: [
      { rota: '/historico', nome: 'Auditoria', icone: 'history', soGestor: true },
      { rota: '/configuracoes', nome: 'Configurações', icone: 'settings' },
    ],
  },
]
