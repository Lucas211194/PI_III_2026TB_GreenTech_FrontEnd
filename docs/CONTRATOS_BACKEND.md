# Contratos de Integração Front-end ↔ Back-end (GreenTech)

Contratos da API Django REST Framework consumida pelo front-end Vue 3, na versão 1.0 (dezembro de 2026). Todas as rotas abaixo ficam sob `/api/` (ex.: `/api/cultura/`). Em desenvolvimento o Vite repassa `/api` para o back-end (`VITE_API_TARGET`), então o navegador fala sempre com a mesma origem. Campos com `*` são obrigatórios.

---

## 1. Convenções globais

- **Autenticação:** JWT (SimpleJWT).
  - Login: `POST /token/` com `{ username, password }` → `{ access, refresh }`. O access vale 1 dia; o refresh, 7 dias.
  - Cabeçalho: `Authorization: Bearer <access>`.
  - Renovação: o interceptor do `apiClient` recebe `401`, chama `POST /token/refresh/` com `{ refresh }` e repete a requisição (com fila para chamadas simultâneas).
  - Logout: `POST /logout/` com `{ refresh }` → `205`; o refresh entra na blacklist.
  - Toda rota exige login, exceto `/token/`, `/token/refresh/` e as duas rotas de IoT (seção 2.8), que usam chave de API.
- **Cargos** (grupos do Django): `admin`, `gerente`, `operador`, `tecnico`. O superusuário conta como admin.
  - **Gestor** = `gerente` ou `admin`.
  - Cadastros (cultura, estufa, mesa, insumo): todos leem, só gestor cria, altera ou exclui (`GestorEscreveTodosLeem`).
  - Usuários (`/funcionarios/`): todos leem, só admin cria, altera ou exclui (`AdminEscreveTodosLeem`).
  - Operações de campo (plantio, manejo, perda, colheita, saída de insumo, venda, resolver alerta, acionar válvula no modo manual): qualquer cargo.
  - Sem permissão → `403` com `{ "detail": "..." }`.
  - O perfil (`/funcionarios/me/`) traz `is_gerente`, `is_admin` e `cargo_display`, que o front usa para esconder ações.
- **Erros:**
  - Regra de negócio (camada de serviços) → `400` com `{ "error": "mensagem" }` (às vezes `403` ou `409`, com o mesmo formato).
  - Validação do DRF → `400` com `{ "campo": ["mensagem"] }`.
  - Permissão e autenticação → `{ "detail": "mensagem" }`.
  - `mensagemDeErro` lê, nesta ordem: texto puro, `error`, `detail`, mensagens por campo e, por fim, o status HTTP.
- **Listas:** sem paginação; as rotas devolvem arrays. `extrairLista` também aceita o formato paginado `{ results }`.
- **Números e datas:** decimais podem chegar como string (`"12.500"`); o front converte com `parseNumero`. Datas em ISO 8601 (`AAAA-MM-DD` ou com hora e fuso), exibidas em `pt-BR`. Filtros de período usam `inicio` e `fim` em `AAAA-MM-DD`.
- **Auditoria:** cadastros, plantios, manejos, perdas, colheitas, movimentações e importações de nota geram registro em `/auditoria/` automaticamente.

---

## 2. Endpoints

### 2.1 Estrutura física

| Rota | Métodos | Contrato | Regras |
| :--- | :--- | :--- | :--- |
| `/estufa/` | `GET`, `POST` | `POST`: `{ nome_setor*, tipo_cultivo*, area_m2 }`. Leitura traz `area_alocada` e `area_disponivel`. | Escrita só gestor. |
| `/estufa/{id}/` | `GET`, `PUT`, `PATCH`, `DELETE` | | Não reduz `area_m2` abaixo da soma das mesas. |
| `/mesa/` | `GET`, `POST` | `POST`: `{ identificacao*, estufa*, area_m2, status_mesa, observacoes }`. Leitura traz `estufa_nome` e `lote_em_cultivo`. | Escrita só gestor. A soma das áreas das mesas não passa da área da estufa. |
| `/mesa/{id}/` | `GET`, `PUT`, `PATCH`, `DELETE` | | Mover para outra estufa respeita a área livre dela. |
| `/estrutura/capacidade/` | `GET` | m² totais, ocupados e livres por estufa e mesa. | |

### 2.2 Culturas (ficha técnica)

| Rota | Métodos | Contrato | Regras |
| :--- | :--- | :--- | :--- |
| `/cultura/` | `GET`, `POST` | Filtros: `?busca= &categoria= &tolera_temp_acima_de= &tolera_umidade_acima_de= &ordering=nome\|-nome\|ciclo\|-ciclo`.<br>`POST`: `{ nome_cultura*, categoria, descricao, tempo_medio_colheita*, temperatura_minima*, temperatura_maxima*, umidade_minima*, umidade_maxima*, umidade_solo_minima, umidade_solo_maxima, espacamento_entre_plantas_cm*, espacamento_entre_linhas_cm*, produtividade_media_kg_m2*, fator_perda_padrao_pct, unidade_base, observacoes, insumos_padrao: [...], unidades_venda: [...] }` | Escrita só gestor. `insumos_padrao` (manejo da ficha) e `unidades_venda` (embalagens) gravam junto e substituem a lista anterior. Só uma embalagem `padrao: true`. |
| `/cultura/{id}/` | `GET`, `PUT`, `PATCH`, `DELETE` | Leitura traz `plantas_por_m2`, `categoria_nome` e `unidade_base_nome`. | Não exclui cultura com lotes (`400`). Embalagem já usada em colheita é desativada, não apagada. |
| `/cultura/{id}/consumo-estimado/` | `GET` | `?area_m2=100` → insumos previstos pela ficha para essa área. | |
| `/cultura/aproveitamento/` | `GET` | Por cultura: quanto as últimas colheitas entregaram do esperado e quanto a ficha prevê. | |

### 2.3 Produção (lotes, manejo e perdas)

| Rota | Métodos | Contrato | Regras |
| :--- | :--- | :--- | :--- |
| `/lotes/` | `GET`, `POST` | Filtros: `?status=AT,PR &cultura= &mesa= &estufa= &busca= &plantio_de= &plantio_ate= &colheita_de= &colheita_ate= &ordering=plantio\|-plantio\|colheita\|-colheita\|area\|-area`.<br>`POST` (plantar): `{ cultura_id*, mesa_id*, area_m2*, data_plantio, observacoes }`. | O plantio baixa os insumos de plantio da ficha. Status: `AT` em cultivo, `PR` pronto para colher (calculado pela data), `CO` colhido, `PE` perdido. |
| `/lotes/{id}/` | `GET`, `PUT`, `PATCH`, `DELETE` | `PUT`/`PATCH`: só `{ observacoes }`. Leitura traz ciclo, previsão, expectativa ajustada, `manejos_pendentes`, `manejo_atrasado` e `ordem_pendente`. | `DELETE` cancela um plantio lançado por engano: só gestor, só sem colheita; estorna as baixas. |
| `/lotes/{id}/manejos/` | `GET` | Sugestões da ficha pendentes, próximos 14 dias e histórico. | |
| `/lotes/{id}/aplicar/` | `POST` | `{ insumo*, quantidade*, item_padrao, data_prevista, aplicado_em, observacao }` | Baixa o estoque na hora (mistura baixa os componentes). Com `item_padrao` + `data_prevista`, responde à sugestão da ficha. |
| `/lotes/{id}/pular-manejo/` | `POST` | `{ item_padrao*, data_prevista*, motivo* }` | Registra que a sugestão não foi aplicada. |
| `/lotes/{id}/registrar_perda/` | `POST` | `{ motivo*, descricao, quantidade, unidade: KG\|UN, total, confirmar_encerramento, data }` | Motivos: `PRAGA`, `DOENCA`, `CLIMA`, `MANUSEIO`, `IRRIGACAO`, `OUTRO`. Perda parcial que zera o esperado exige `confirmar_encerramento: true`. `total: true` marca o lote como perdido. |
| `/lotes/{id}/historico/` | `GET` | Linha do tempo: plantio, manejos aplicados ou pulados, alterações, perdas e colheitas. | |
| `/perdas/` | `GET` | `?lote= &cultura= &motivo= &inicio= &fim=` | Somente leitura; registrar pelo lote. |
| `/perdas/resumo/` | `GET` | Soma por motivo e por cultura (kg e unidade). | |
| `/producao/preview/` | `POST` | Mesmo corpo do plantio → plantas, produção esperada, data prevista e insumos, sem gravar. | |
| `/producao/previa-aplicacao/` | `POST` | `{ insumo*, quantidade* }` → quanto sai de cada produto, sem gravar. | |
| `/producao/resumo/` | `GET` | Números do topo da tela de Produção. | |
| `/producao/previsao-safra/` | `GET` | `?semanas=8 &cultura=` → colheita prevista por semana e cultura, com faixa mínima e máxima, lotes e modelo usado. | RF02 revisado: a safra é calculada a partir dos lotes, não cadastrada. |
| `/producao/disponibilidade/` | `GET` | `?cultura=* &quantidade=* &data=* &unidade_venda=` → estoque do produto + colheita prevista até a data, nos cenários esperado e pessimista. | |

### 2.4 Colheita e produto colhido

| Rota | Métodos | Contrato | Regras |
| :--- | :--- | :--- | :--- |
| `/ordens-colheita/` | `GET`, `POST` | Filtros: `?status=PENDENTE,REALIZADA &cultura= &lote= &inicio= &fim= &ordering=prevista\|-prevista\|encerrada\|-encerrada`.<br>`POST`: `{ lote*, data_prevista* }`. | Nunca há duas ordens pendentes no mesmo lote: se já existe, o `POST` devolve a aberta. |
| `/ordens-colheita/{id}/` | `GET` | Esperado, colhido até agora, perda e colheitas da ordem. | |
| `/ordens-colheita/{id}/encerrar/` | `POST` | | Calcula a perda e fecha o lote (`CO`). |
| `/ordens-colheita/{id}/cancelar/` | `POST` | | Só sem colheitas lançadas. |
| `/colheita/` | `GET`, `POST` | Filtros: `?lote= &cultura= &ordem= &inicio= &fim=`.<br>`POST`: `{ ordem ou lote_id, quantidade_colhida, unidade_venda, quantidade_unidades, data_colheita, observacao, encerrar }`. | Informe `quantidade_colhida` (unidade base) ou `unidade_venda` + `quantidade_unidades`; o servidor converte. O funcionário é o usuário logado. A colheita entra no estoque do produto. Sem edição nem exclusão. |
| `/produtos-estoque/` | `GET` | `?cultura= &com_saldo=1` → saldo por cultura e embalagem. | Somente leitura. |
| `/movimentos-produto/` | `GET`, `POST` | Filtros: `?produto= &cultura= &tipo= &inicio= &fim=`.<br>`POST`: `{ produto*, tipo*: SAIDA_VENDA\|SAIDA_PERDA, quantidade*, justificativa }`. | Saldo insuficiente → `400`. |
| `/movimentos-produto/{id}/estornar/` | `POST` | `{ motivo }` | Desfaz uma saída. |

### 2.5 Insumos e notas fiscais

| Rota | Métodos | Contrato | Regras |
| :--- | :--- | :--- | :--- |
| `/insumos/` | `GET`, `POST` | `POST`: `{ nome*, unidade*, tipo, estoque_minimo, validade, fornecedor, saldo_inicial, componentes }`. Leitura traz `quantidade_atual` e `abaixo_do_minimo`. | Escrita só gestor. Tipos: `FE` fertilizante, `DF` defensivo, `SB` substrato, `MU` muda ou semente, `MI` mistura (receita em `componentes`, sem saldo próprio), `OU` outro. `quantidade_atual` é só leitura; `saldo_inicial` lança a primeira entrada. |
| `/insumos/{id}/` | `GET`, `PUT`, `PATCH`, `DELETE` | | Não exclui insumo com movimentações. |
| `/movimentacoes-insumo/` | `GET`, `POST` | Filtros: `?insumo= &tipo=A,B &funcionario= &inicio= &fim=`.<br>`POST`: `{ insumo_id*, tipo_movimentacao*, quantidade*, motivo, observacoes }`. | Histórico imutável. Operador lança só `SAIDA_MANUAL` e `PERDA`; `ENTRADA_MANUAL` e `AJUSTE` (quantidade com sinal) só gestor. Saldo nunca fica negativo. Saída de mistura vira uma movimentação por componente (resposta em lista). Tipos gerados pelo sistema: `ENTRADA_NOTA`, `SAIDA_PLANTIO`, `SAIDA_MANUTENCAO`, `ESTORNO`. |
| `/movimentacoes-insumo/{id}/estornar/` | `POST` | `{ motivo }` | Só gestor. |
| `/estoque/previsao-prophet/` | `GET` | `?recalcular=1 &limite=N` → data prevista de fim por insumo, mais críticos primeiro, com o modelo usado (Prophet ou média móvel). | RF09. |
| `/estoque/ocr-nota-fiscal/` | `POST` | `multipart/form-data`, campo **`documento`**: XML da NF-e ou PDF do DANFE.<br>Resposta: `{ origem: xml\|danfe\|texto, chaveAcesso, numero, serie, dataEmissao, fornecedor, cnpjFornecedor, valorTotal, itens: [...], avisos: [...] }`.<br>Item: `{ codigo, descricao, ncm, unidade, quantidade, valorUnitario, valor, conferir?, insumoSugerido: { id, nome, unidade, similaridade } \| null, tipo?, descricaoNota?, quantidadeNota?, unidadeNota? }`. | Não grava nada. Com insumo parecido já cadastrado, `descricao` vira o nome dele (o original fica em `descricaoNota`) e `tipo` vem `insumo` ou `muda`. Embalagem com conteúdo na descrição (`SC 25KG` × 4) é convertida para kg ou L (original em `quantidadeNota`/`unidadeNota`). Cada sugestão ou conversão gera um aviso. `409` se a nota já foi importada; `422` se o arquivo não for lido. Imagem não é aceita. |
| `/estoque/confirmar-lote-nf/` | `POST` | `{ numero, serie, chaveAcesso, cnpjFornecedor, fornecedor, dataEmissao, origem, valorTotal, itens*: [{ descricao*, quantidade*, unidade, tipo: insumo\|muda }] }` | Cada item vira `ENTRADA_NOTA` no insumo de mesmo nome (criado se não existir). Uma transação só; `409` para nota repetida (por chave ou por CNPJ + série + número). |
| `/estoque/` | `GET` | | **Obsoleta**: histórico antigo de movimentação de lote, somente leitura. |

### 2.6 Monitoramento e alertas

| Rota | Métodos | Contrato | Regras |
| :--- | :--- | :--- | :--- |
| `/clima/` | `GET`, `POST` | Leitura: `{ id, mesa_id, mesa_identificacao, data_registro, temperatura, umidade, luminosidade, ventilacao, umidade_solo, co2, ph, simulado, observacoes, avaliacao }`. | Ordenado por `-data_registro`. Toda leitura nova passa pelos observadores: alertas (RF06) e IA da irrigação (RF10). |
| `/clima/{id}/` | `GET`, `PUT`, `PATCH`, `DELETE` | | |
| `/clima/ultimas/` | `GET` | Leitura mais recente de cada mesa (dashboard). | |
| `/alertas/` | `GET` | `?status=ativo\|resolvido &gravidade=atencao\|critico &parametro= &mesa=` → `{ id, mesaId, mesaIdentificacao, parametro, parametroNome, gravidade, mensagem, valorLido, faixaEsperada, acaoSugerida, status, simulado, dataHora, normalizadoEm, resolvidoEm, resolvidoPor }`. | Criados só pelo sistema. `normalizadoEm` marca que a leitura voltou à faixa; o alerta continua ativo até alguém resolver. |
| `/alertas/{id}/resolver/` | `PATCH` | | Qualquer cargo. |

### 2.7 Irrigação inteligente (RF10)

| Rota | Métodos | Contrato | Regras |
| :--- | :--- | :--- | :--- |
| `/irrigacao/status/` | `GET` | `{ modo, modo_nome, modo_atualizado_em, modo_atualizado_por, pode_alterar_modo, pode_acionar, localizacao_configurada, previsao_chuva, resumo: { abertas, total, consumo_hoje_l }, valvulas: [...], mesas_sem_valvula: [...] }` | Painel da tela de Irrigação. |
| `/irrigacao/modo/` | `POST` | `{ modo*: MANUAL\|AUTOMATICO_IA }` | Só gestor. No manual a IA só sugere. |
| `/irrigacao/acionar/` | `POST` | `{ mesa*, abrir*: true\|false, motivo }` | Só no modo manual; qualquer cargo. |
| `/irrigacao/avaliar/` | `POST` | | Roda a árvore de decisão agora para todas as mesas. Só gestor. |
| `/irrigacao/decisoes-ia/` | `GET` | `?mesa= &limite= (padrão 50, máx. 200) &so_mudancas=1` | |
| `/irrigacao/acionamentos/` | `GET` | `?mesa= &origem=IA\|MANUAL\|DISPOSITIVO &limite=` | |
| `/irrigacao/` | `GET`, `POST` | Registros das válvulas: `{ valvula_id, mesa_id, status_atual, fluxo_l_min, consumo_ciclo_l, simulado, observacoes, data_registro }`. | |
| `/irrigacao/{id}/` | `GET`, `PUT`, `PATCH`, `DELETE` | | |

### 2.8 Dispositivos IoT (sensores reais ou simulados)

| Rota | Métodos | Contrato | Regras |
| :--- | :--- | :--- | :--- |
| `/clima/receber_dados_iot/` | `POST` | `{ mesa_id*, temperatura*, umidade*, luminosidade*, ventilacao*, umidade_solo, co2, ph, simulado }` | Cabeçalho `Authorization: Api-Key <IOT_API_KEY>`, sem JWT. Sem a variável configurada no servidor, a ingestão fica bloqueada. |
| `/irrigacao/atualizar_status/` | `POST` | `{ valvula_id*, mesa_id*, status_atual, fluxo_l_min, consumo_ciclo_l, simulado }` | Mesma chave de API. |

Os simuladores do back-end (`python manage.py simular_leituras` e `simular_irrigacao`) usam estas mesmas rotas e este mesmo contrato.

### 2.9 Usuários, configuração e auditoria

| Rota | Métodos | Contrato | Regras |
| :--- | :--- | :--- | :--- |
| `/funcionarios/me/` | `GET`, `PATCH` | `PATCH`: `{ nome_completo, cpf, telefone }`. Leitura traz `username`, `email`, `data_entrada`, `cargo_display`, `is_gerente` e `is_admin`. | Qualquer cargo, sobre o próprio perfil. |
| `/funcionarios/me/alterar-senha/` | `POST` | `{ senha_atual*, nova_senha*, confirmar_senha* }` | |
| `/funcionarios/` | `GET`, `POST` | `POST`: `{ nome_completo*, cpf*, telefone }` | Escrita só admin. O front guarda só `{ id, nome }` da lista (privacidade). |
| `/funcionarios/{id}/` | `GET`, `PUT`, `PATCH`, `DELETE` | | Escrita só admin. |
| `/configuracao/localizacao/` | `GET`, `PUT` | `GET` → `{ configurada, pode_editar, localizacao }`. `PUT`: `{ cidade, estado, pais, latitude, longitude, fuso_horario }` (vindos da busca de cidades). | `PUT` só gestor. Usada pela previsão de chuva da irrigação. |
| `/configuracao/cidades/` | `GET` | `?q=mogi` → cidades com coordenadas (Open-Meteo). | |
| `/auditoria/` | `GET` | `?tipo=A,B &usuario= &entidade= &entidade_id= &inicio= &fim=` (até 1000 registros, mais recentes primeiro). | Só gestor. Somente leitura. |
| `/auditoria/csv/` | `GET` | Mesmos filtros, em CSV. | Só gestor. |
| `/funcionarios/auditoria/` | `GET` | Formato antigo (`id_log, usuario, acao, tabela_afetada, registro_afetado, detalhes, data_hora`). | **Obsoleta**: use `/auditoria/`. Só gestor. |

### 2.10 Assistente (RF12)

| Rota | Métodos | Contrato | Regras |
| :--- | :--- | :--- | :--- |
| `/ia/chat-assistant/` | `POST` | `{ mensagem*: até 2000 caracteres, historico: [{ papel: usuario\|assistente, texto }] }` → `{ mensagem, consultas: [nomes das consultas feitas] }` | Qualquer cargo. Só consulta: o assistente lê pelas rotas `GET` desta API, com as permissões de quem pergunta (ex.: operador não vê a auditoria). O servidor usa as últimas 10 mensagens do histórico. `503` com `{ error }` quando o modelo de linguagem não está configurado ou não responde. |

---

## 3. Feature flags

`src/config/features.js` lê as variáveis `VITE_FEATURE_*` do `.env` do front. Com a flag desligada, a tela mostra `RecursoIndisponivel` e não chama a API.

| Flag | Variável | Rota | Situação no back-end |
| :--- | :--- | :--- | :--- |
| `previsaoEstoque` | `VITE_FEATURE_PREVISAO_ESTOQUE` | `/estoque/previsao-prophet/` | Pronta. |
| `irrigacaoIA` | `VITE_FEATURE_IRRIGACAO_IA` | `/irrigacao/status/`, `/irrigacao/modo/`, `/irrigacao/decisoes-ia/` e demais da seção 2.7 | Pronta. |
| `iaChat` | `VITE_FEATURE_IA_CHAT` | `/ia/chat-assistant/` | Pronta (seção 2.10). Precisa de `GEMINI_API_KEY` no back-end; sem ela a rota responde `503`. |
| `ocrImagem` | `VITE_FEATURE_OCR_IMAGEM` | `/estoque/ocr-nota-fiscal/` com imagem | Fora do escopo: a leitura aceita só XML e PDF. Manter `false`. |
| `dashboardResumo` | `VITE_FEATURE_DASHBOARD_RESUMO` | Nenhuma | Declarada, mas nenhuma tela usa. |
