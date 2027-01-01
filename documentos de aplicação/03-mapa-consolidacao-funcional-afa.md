# AFA Languages — Mapa de consolidação funcional

**Versão:** 1.0  
**Data:** 1 de Janeiro de 2027  
**Branch:** `saas/afa-platform`  
**Repositório:** `anilsonmentor-pixel/afa-languages`  
**Supabase:** `mnskaezqmergkvzemkdg`  
**Estado:** mapa de execução; não autoriza eliminação de dados, migrações destrutivas ou publicação em produção.

## 1. Decisão de consolidação

O produto central é uma escola/plataforma SaaS de aprendizagem de línguas. A navegação e o desenvolvimento devem servir primeiro o ciclo completo:

**Visitante → conta → avaliação/curso → plano → pagamento validado → inscrição activa → aulas → materiais/tarefas → avaliação/progresso → renovação.**

AFA é, nesta fase, o único operador/tenant. Não implementar já um SaaS white-label para escolas terceiras. Não confundir subscrição digital com contratação de aulas ao domicílio.

## 2. Mapa de módulos

| Domínio / módulo existente | Evidência disponível | Decisão | Trabalho necessário |
|---|---|---|---|
| Autenticação e perfis | `profiles`; autenticação Supabase; aplicação consulta perfil por ID e papel | **Preservar e corrigir** | Validar criação de perfil, recuperação, confirmação de email, sessão e redireccionamento por papel. Testar visitante/aluno/professor/admin. |
| Cursos e catálogo | Tabelas de cursos; 3 cursos registados na auditoria anterior | **Preservar** | Tornar catálogo e planos configuráveis; validar idioma, nível, estado publicado e conteúdo. |
| Leads e visitantes | 3 leads e 1.417 visitas observadas na auditoria anterior; ficheiros de negócio e visitantes no frontend | **Integrar no CRM** | Ligar lead → contacto → avaliação → proposta/plano → conversão. Preservar histórico e origem. |
| Inscrições | Tabelas existentes; 0 registos na auditoria anterior | **Prioridade crítica** | Corrigir formulário e validação; impedir duplicados; criar inscrição apenas após condições comerciais definidas. |
| Planos e subscrições | Modelo SaaS definido no documento de arquitectura; estado real do fluxo ainda por provar | **Implementar/reutilizar após inspecção** | Confirmar se existem tabelas equivalentes. Não criar duplicados. Implementar estados e regras de acesso no servidor. |
| Pagamentos | Tabelas existentes; 0 registos na auditoria anterior | **Prioridade crítica** | Pedido de pagamento, comprovativo privado, revisão administrativa, confirmação auditável e reconciliação. Não confiar em estado enviado pelo browser. |
| Aulas, agenda e presenças | 1 aula e 0 presenças na auditoria anterior; `classroom.js` | **Preservar e integrar** | Ligar inscrição activa → agenda → professor → sessão → presença → feedback. Validar conflitos e permissões. |
| Materiais e documentos | 1 material na auditoria anterior; `materials.js`, `files.js` | **Preservar** | Acesso por papel e inscrição; Storage privado; limites de ficheiro; autorização no servidor. |
| Mensagens e notificações | 10 mensagens e 98 notificações na auditoria anterior; `chat.js`, `inbox.js` | **Preservar e simplificar** | Unificar pontos de entrada, estados lidos/não lidos e notificações transaccionais. |
| Dashboard e relatórios | `dashboard.js`, `charts.js` | **Integrar** | Exibir apenas métricas derivadas de dados reais; separar indicadores comerciais, académicos e financeiros. |
| Administração / configurações | `settings.js`, `club-admin.js`, `business.js` | **Preservar o núcleo; reorganizar** | Um painel administrativo com permissões e menus por função. Não expor ferramentas técnicas a alunos. |
| AFA Club / comunidade | Conjunto de tabelas e código próprios; actividade descrita como baixa | **Adiar / esconder da navegação principal** | Manter dados e código. Reavaliar quando houver utilização e responsável operacional. |
| Loja / encomendas | 2 produtos e 1 encomenda na auditoria anterior | **Adiar** | Manter acessível apenas se houver operação comercial real; não misturar com checkout de subscrição. |
| AFA Services / WAL / eventos | Código e estruturas próprias identificados na auditoria | **Separar como módulos secundários** | Confirmar proprietário, finalidade, rotas e utilização. Não misturar com o percurso de aprendizagem. |
| CMS e website público | `site.js`, `areas-cms.js`, páginas públicas | **Preservar** | Separar conteúdo público do portal autenticado; não quebrar SEO, formulários ou ligações. |
| Integrações Google e automações | Edge Functions `afa-google`, `afa-events`, `automacoes-email` | **Auditar antes de activar ou remover** | Inventariar segredos, callbacks, permissões, logs e chamadas. Testar em ambiente seguro. |

**Nota de evidência:** contagens e estados acima são os resultados da auditoria anterior, não uma nova leitura em tempo real. Antes de qualquer migração, voltar a consultar o estado actual do Supabase.

## 3. Navegação-alvo

### Público
- Início
- Cursos e idiomas
- Planos
- Como funciona
- Entrar / criar conta
- Contactos e suporte

### Aluno / encarregado
- Visão geral
- A minha aprendizagem
- Aulas e calendário
- Materiais e tarefas
- Avaliações e progresso
- Subscrição e pagamentos
- Mensagens e suporte
- Perfil

### Professor
- Visão geral
- Agenda
- As minhas turmas/alunos
- Aulas e presenças
- Materiais e tarefas
- Feedback
- Perfil e disponibilidade

### Administração
- Visão geral
- CRM e admissões
- Alunos e encarregados
- Professores
- Cursos, idiomas e níveis
- Planos e subscrições
- Pagamentos e reconciliação
- Agenda e aulas
- Conteúdos e materiais
- Comunicação e suporte
- Relatórios
- Utilizadores, papéis e auditoria
- Configurações e integrações

Menus devem ser gerados por permissões reais. Ocultar um item na interface não substitui autorização RLS/API.

## 4. Regras de preservação e eliminação

1. **Não apagar tabelas, colunas, buckets, funções, triggers, políticas ou registos nesta fase.**
2. Não renomear tabelas nem colunas para “limpar” nomes; primeiro criar mapa de compatibilidade.
3. Antes de desactivar um módulo, pesquisar referências no frontend, Edge Functions, SQL, triggers, cron, Storage e integrações.
4. Registar contagem de linhas e export/backup apropriado antes de qualquer alteração de dados.
5. Cada alteração de schema deve ser uma migration pequena, versionada, testada e reversível sempre que possível.
6. Não executar alterações globais em RLS, grants ou funções `SECURITY DEFINER`.
7. Nunca colocar `service_role` ou outros segredos no frontend, Git ou documentos.
8. Produção fica intacta até haver testes de aceitação e plano de reversão.

## 5. Sequência de implementação

### Sprint 1 — Inventário e segurança
- Exportar inventário actual de tabelas, colunas, relações, índices, triggers, RPCs, políticas RLS, buckets e Edge Functions.
- Mapear cada chamada Supabase dos módulos activos para a tabela/RPC correspondente.
- Identificar rotas órfãs, scripts não carregados e duplicações de interface.
- Criar matriz de permissões por papel e testar acesso negado por defeito.
- Confirmar qual o projecto Vercel e o comando/build da branch de desenvolvimento.

**Aceitação:** cada rota e estrutura de dados tem finalidade, proprietário, dependências e estado documentados.

### Sprint 2 — Ciclo comercial
- Catálogo e planos mensal/anual configuráveis.
- Registo, login, recuperação e perfis.
- Pedido de subscrição e pagamento.
- Comprovativo privado e validação administrativa.
- Activação, suspensão e expiração de acesso a partir do estado confirmado.

**Aceitação:** uma conta de teste percorre registo → escolha de plano → pedido de pagamento → validação → acesso correcto; utilizadores sem pagamento confirmado não recebem acesso pago.

### Sprint 3 — Ciclo académico
- Inscrição e colocação por nível.
- Atribuição de professor e agenda.
- Sessões, presenças, materiais e tarefas.
- Feedback e progresso visível.

**Aceitação:** um aluno activo tem aulas atribuídas e histórico; um professor só vê os alunos e sessões autorizados.

### Sprint 4 — Operação SaaS
- CRM, suporte e automações.
- Relatórios de receita recorrente, renovação, churn e progresso.
- Reconciliação e auditoria.
- Simplificação de menus e desactivação visual de módulos secundários, sem apagar dados.

**Aceitação:** os principais indicadores são calculados a partir de dados reais e reconciliáveis.

## 6. Matriz de testes obrigatória

| Cenário | Resultado esperado |
|---|---|
| Visitante abre área privada | Redireccionado para autenticação |
| Aluno sem subscrição activa tenta abrir conteúdo pago | Acesso negado no servidor |
| Aluno com subscrição activa | Acesso apenas ao curso/recursos incluídos |
| Professor consulta turma não atribuída | Acesso negado |
| Professor regista presença numa sessão atribuída | Operação permitida e auditável |
| Admin valida comprovativo | Pagamento muda de estado com autor e data registados |
| Browser envia manualmente estado “paid” | Estado ignorado; só servidor/admin autorizado confirma |
| Utilizador tenta ler ficheiro de outro aluno | Acesso negado |
| Subscrição expira ou é cancelada | Acesso conforme política comercial, sem apagar histórico |
| Utilizador termina sessão | Tokens/sessão terminados e páginas privadas protegidas |

## 7. Divisão de trabalho

**Backend / ChatGPT**
- Supabase, schema, RLS, RPCs, autenticação, pagamentos, subscrições, integrações, testes e previews.
- Documentar contratos de dados e não mudar APIs sem avisar o frontend.

**Claude**
- Sistema visual, UX, responsividade, componentes, hierarquia de navegação e estados de interface em todas as áreas.
- Não alterar schema, políticas, segredos, lógica de pagamento ou produção.
- Entregar PR com screenshots, rotas verificadas e lista de alterações.

**Contrato de integração**
- Uma branch de integração acordada: `saas/afa-platform`.
- Claude pode trabalhar numa branch própria e abrir PR para esta branch.
- Não editar simultaneamente os mesmos ficheiros.
- Backend fornece nomes de tabelas, campos, RPCs e estados confirmados antes da integração.
- Nenhuma publicação em produção sem aprovação e testes.

## 8. Próximas tarefas técnicas imediatas

1. Ler a estrutura completa da branch e identificar todas as páginas, scripts e dependências.
2. Consultar o schema actual do Supabase e cruzar chamadas reais do código com tabelas e funções.
3. Gerar uma matriz rota → papel → ficheiros → tabelas/RPCs → estado.
4. Corrigir primeiro os bloqueios de inscrição/autenticação/pagamento que forem reproduzíveis.
5. Criar testes de integração para o percurso completo antes de mexer em módulos secundários.

**Estado actual:** branch de trabalho criada a partir de `afa-site-extraido`; este documento é apenas o mapa de consolidação. Não foram alterados dados Supabase nem a branch de produção.
