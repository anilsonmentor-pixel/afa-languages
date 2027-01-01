# AFA Languages — Arquitectura SaaS, modelo operacional e organograma

**Versão:** 1.0  
**Data:** 1 de Janeiro de 2027  
**Estado:** Documento de execução — não autoriza alterações destrutivas nem publicação em produção  
**Base técnica confirmada:** Supabase `mnskaezqmergkvzemkdg`; GitHub `anilsonmentor-pixel/afa-languages`; branch de trabalho `saas/afa-platform-foundation`.

---

## 1. Decisão de produto

A AFA Languages deve evoluir de um website com áreas internas para uma **plataforma digital de aprendizagem de línguas com receita recorrente**. O produto principal é o serviço de aprendizagem: descoberta e inscrição, subscrição mensal/anual, percurso de aprendizagem, aulas, materiais, avaliação, acompanhamento e renovação.

A plataforma deve servir três perfis centrais:
- **Aluno / encarregado:** subscrição, aulas, materiais, progresso, pagamentos, suporte e notificações.
- **Professor:** agenda, turmas/alunos atribuídos, materiais, presenças, tarefas e feedback.
- **Administração AFA:** catálogo, planos, inscrições, pagamentos, professores, conteúdos, suporte, relatórios e configurações.

A primeira versão comercial deve priorizar inglês e o mercado de Luanda, mantendo a arquitectura preparada para outros idiomas e mercados. Aulas ao domicílio podem continuar como modalidade operacional, mas não devem ser confundidas com a subscrição digital nem anunciadas com capacidade que a operação não consegue cumprir.

### Decisão importante: SaaS de aprendizagem vs. SaaS para escolas

Nesta fase, “SaaS” significa que o aluno acede a um serviço digital continuamente actualizado, com conta, subscrição recorrente e funcionalidades de aprendizagem. Não significa ainda vender licenças white-label a outras escolas. A oferta B2B/white-label pode ser uma fase futura, depois de a operação B2C estar estável.

---

## 2. Benchmark competitivo: o que adoptar e o que não copiar

A pesquisa pública aponta para dois grupos diferentes de referência:

| Referência | Modelo observado publicamente | Elementos relevantes para AFA |
|---|---|---|
| Preply | Marketplace de tutores e aprendizagem individual | Perfis e adequação de professores, experiência do aluno, produto, apoio ao cliente, marketing/growth, dados e B2B como funções organizacionais distintas. |
| Lingoda | Escola de línguas online com gestão executiva identificada | Separação clara entre direcção, tecnologia, operações, estratégia e qualidade da experiência. |
| Duolingo | Plataforma de aprendizagem com modelo freemium e subscrições | Retenção, aprendizagem contínua, experimentação de produto e utilização de IA para apoiar a experiência; não copiar a dependência de escala global. |
| Teachworks | Software de gestão para escolas de línguas | Gestão de alunos/professores, horários, aulas individuais e de grupo, faturação, presenças e notas de aula. |
| LearnCube | Software de escola online / sala de aula virtual | Portal de alunos e professores, agenda, pagamentos, biblioteca, relatórios, analytics e APIs. |
| Teach 'n Go | Gestão operacional de escolas | Horários sem conflitos, presenças, pagamentos, comunicação, relatórios e portal móvel. |
| Kiwiversity | Gestão de escolas de línguas baseada em créditos/aulas | Saldo de aulas, renovação, alertas de pagamento, facturação de professores e fluxo compra → inscrição → acesso. |

**Leitura:** AFA deve combinar a experiência pedagógica e de retenção de uma plataforma de aprendizagem com os controlos operacionais de um sistema de gestão escolar. Não deve lançar dezenas de módulos desconectados.

### Organogramas públicos: factos e inferência

Preply publica cargos de CEO, CTO, COO, CPO, CFO, Customer Experience, Growth/Performance Marketing, Product, B2B, Data/AI, People e Design. Lingoda publica CEO/Managing Director, co-fundador/Managing Director, CTO, COO e CSO. Estas páginas mostram funções de liderança, não o organograma interno completo nem o número real de equipas.

AFA deve adoptar as **funções** abaixo em escala inicial; não deve contratar um executivo para cada cargo. Uma pessoa pode acumular várias responsabilidades, mas cada processo precisa de um responsável claro.

---

## 3. Organograma recomendado para a fase inicial

```text
Fundador / Direcção Geral
│
├── Produto e Tecnologia
│   ├── Plataforma e engenharia
│   ├── Dados, integrações e segurança
│   └── Produto, UX e qualidade
│
├── Direcção Pedagógica
│   ├── Currículo, níveis e avaliação
│   ├── Professores e qualidade de ensino
│   └── Conteúdos e materiais
│
├── Operações Académicas
│   ├── Inscrições e colocação
│   ├── Agenda, aulas e presenças
│   └── Suporte ao aluno e encarregado
│
├── Comercial e Growth
│   ├── Aquisição e parcerias
│   ├── CRM, conversão e retenção
│   └── Comunicação e marca
│
└── Financeiro e Administração
    ├── Planos, cobranças e reconciliação
    ├── Reembolsos e controlo financeiro
    └── Pessoas, contratos e conformidade
```

**Responsabilidade executiva:** a Direcção Geral responde por estratégia, orçamento e resultados; Produto/Tecnologia responde por disponibilidade, segurança e evolução; Pedagogia responde pela qualidade e progresso; Operações responde pela execução diária; Comercial/Growth responde por aquisição e retenção; Financeiro responde pela integridade das cobranças e relatórios.

---

## 4. Arquitectura funcional do produto

### 4.1 Área pública
- Página inicial e proposta de valor.
- Catálogo de idiomas, cursos e percursos.
- Explicação dos planos mensal e anual.
- Diagnóstico/avaliação inicial.
- Registo e autenticação.
- Perguntas frequentes, contactos e suporte.
- Checkout e confirmação de subscrição.

### 4.2 Portal do aluno / encarregado
- Perfil e preferências.
- Estado da subscrição, renovação e histórico de pagamentos.
- Plano de aprendizagem e nível CEFR quando aplicável.
- Calendário de aulas e sessões.
- Sala/aula online ou detalhes da aula presencial/domiciliária.
- Materiais, tarefas e avaliações.
- Presenças, progresso por competência e feedback.
- Notificações e suporte.

### 4.3 Portal do professor
- Perfil profissional e idiomas/níveis autorizados.
- Disponibilidade e agenda.
- Alunos/turmas atribuídos.
- Plano da aula, materiais e tarefas.
- Registo de presença e conteúdo ministrado.
- Feedback e sinalização de incidentes.
- Resumo de aulas realizadas para cálculo de remuneração, quando aplicável.

### 4.4 Administração
- Dashboard operacional e financeiro.
- CRM de pedidos, leads e acompanhamento.
- Gestão de alunos, encarregados e professores.
- Cursos, níveis, planos, preços e modalidades.
- Inscrições, subscrições, pagamentos e comprovativos.
- Agenda, conflitos, substituições e cancelamentos.
- Conteúdos, materiais e avaliações.
- Comunicação e automações.
- Relatórios, permissões, auditoria e configurações.

### 4.5 Módulos que ficam fora do núcleo inicial
Loja de produtos, comunidade social, eventos/WAL, clube de membros e catálogos empresariais não devem dominar a navegação principal. Preservar dados e código; esconder/adiar funcionalidades sem fluxo de utilizador comprovado. Não apagar tabelas até concluir análise de dependências, políticas e utilização real.

---

## 5. Modelo comercial de subscrição

Criar planos configuráveis no painel, em vez de preços escritos directamente no código. Cada plano deve suportar:
- periodicidade mensal ou anual;
- idioma, curso, nível e modalidade incluídos;
- número de aulas/sessões ou acesso ao conteúdo;
- limites de utilização e regras de renovação;
- preço, moeda, desconto anual e período experimental, se aprovado;
- estado activo/inactivo e datas de validade;
- regras de pausa, cancelamento, reembolso e mudança de plano.

**Não inventar preços nem prometer acesso ilimitado.** Os preços, limites e condições devem ser aprovados pela Direcção antes de publicação.

### Ciclo de subscrição

```text
Visitante → Registo → Avaliação / escolha de percurso
        → Escolha de plano → Pagamento iniciado
        → Pagamento confirmado → Subscrição activa
        → Acesso concedido → Aprendizagem e acompanhamento
        → Aviso de renovação → Renovação / pausa / cancelamento
```

Estados mínimos: `pending`, `trialing`, `active`, `past_due`, `paused`, `cancelled`, `expired`. O acesso do aluno deve depender do estado confirmado da subscrição, nunca apenas de uma mensagem de sucesso no browser.

Para Angola, o sistema deve permitir registo manual de pagamentos (por exemplo, transferência/Multicaixa Express) com comprovativo e validação administrativa, sem marcar pagamentos como confirmados automaticamente. Integração automática com gateway só depois de credenciais e API oficialmente disponíveis e testadas.

---

## 6. Modelo de dados: entidades de negócio necessárias

Mapear e reutilizar primeiro as tabelas existentes. A lista seguinte é o modelo lógico-alvo, não uma ordem para criar tabelas novas.

| Domínio | Entidades |
|---|---|
| Identidade | profiles, roles/permissões, responsáveis/encarregados |
| Catálogo | languages, courses, levels, learning_paths, modules |
| Comercial | leads, assessments, offers, plans, subscriptions |
| Financeiro | invoices, payments, payment_proofs, refunds, ledger |
| Académico | enrollments, lessons/sessions, class_groups, attendance |
| Aprendizagem | materials, assignments, submissions, assessments, progress |
| Pessoas | teacher_profiles, availability, assignments, teacher_payouts |
| Comunicação | messages, notifications, templates, event_outbox |
| Plataforma | settings, audit_logs, integrations, feature_flags |

**Regra de desenho:** uma subscrição pode gerar uma inscrição activa; uma inscrição pode ter muitas sessões; uma sessão tem presenças e feedback; cada pagamento pertence a uma factura ou obrigação de cobrança. Evitar duplicar o mesmo estado em tabelas diferentes.

**Multi-tenancy:** não implementar multi-tenant para escolas terceiras nesta fase. Preparar separação lógica para futura expansão, mas manter a AFA como tenant único até existir necessidade comercial validada.

---

## 7. Inventário técnico observado no Supabase

Project ID confirmado: `mnskaezqmergkvzemkdg`, estado `ACTIVE_HEALTHY`, região `eu-west-1`.

Contagens observadas na auditoria:
- perfis: 9;
- cursos: 3;
- inscrições: 0;
- pagamentos: 0;
- aulas: 1;
- presenças: 0;
- leads: 3;
- mensagens: 10;
- notificações: 98;
- visitas ao site: 1.417;
- materiais: 1;
- produtos da loja: 2; encomendas: 1.

As tabelas de núcleo académico já existem, mas o fluxo comercial-académico ainda não demonstra actividade ponta a ponta: não há inscrições nem pagamentos registados, e não há presenças. Isto é a prioridade funcional.

Existem também tabelas de clube/comunidade/loja/eventos com actividade baixa ou nula. Não assumir que são lixo: confirmar dependências no código, funções SQL, triggers, Storage e integrações antes de desactivar ou remover.

### Segurança — bloqueio antes de abrir a plataforma ao público
A auditoria Supabase devolveu avisos relativos a funções `SECURITY DEFINER`, políticas permissivas duplicadas e configuração de segurança. A revisão deve:
1. identificar função por função quem precisa de executar;
2. validar se cada função verifica o papel e o registo do utilizador;
3. testar RLS para visitante, aluno, professor e admin;
4. garantir que comprovativos e documentos ficam em buckets privados;
5. rever autenticação, recuperação de conta e protecção contra credenciais comprometidas;
6. testar com contas de teste de cada papel;
7. documentar cada mudança em migration reversível.

Não aplicar um `GRANT/REVOKE` global nem remover políticas em lote sem análise do código e testes.

---

## 8. Indicadores SaaS e académicos

### Receita e subscrição
- MRR (receita recorrente mensal) e ARR (receita recorrente anualizada).
- Novas subscrições, renovações, upgrades/downgrades.
- Churn de clientes e churn de receita.
- Receita por plano, idioma e modalidade.
- Pagamentos pendentes, falhados e recuperados.
- Reembolsos e receita líquida.

### Aquisição e sucesso do aluno
- Leads por canal e tempo de primeira resposta.
- Conversão de visitante → registo → avaliação → pagamento.
- Activação: primeiro acesso e primeira aula concluída.
- Frequência de utilização e aulas realizadas.
- Retenção por coorte e renovação.
- Progresso por nível/competência e conclusão de módulos.
- Satisfação, pedidos de suporte e tempo de resolução.

Não definir metas numéricas sem uma linha de base real. Primeiro instrumentar os eventos e recolher dados fiáveis.

---

## 9. Roadmap de execução por etapas

### Fase 0 — Consolidar e proteger
- Confirmar a branch da aplicação e o projecto Vercel associado.
- Mapear rotas, módulos, chamadas Supabase, tabelas, RPCs, Storage e Edge Functions.
- Criar matriz de permissões e testes RLS.
- Separar produção de desenvolvimento.
- Documentar integrações e variáveis de ambiente sem expor segredos.

**Critério de saída:** cada módulo tem dono, finalidade, estado e dependências identificados.

### Fase 1 — Produto comercial mínimo
- Catálogo e planos mensal/anual configuráveis.
- Registo, login, recuperação e perfis.
- Checkout/solicitação de pagamento e validação administrativa.
- Activação e suspensão de acesso conforme estado de subscrição.
- Emails/notificações transaccionais.

**Critério de saída:** um aluno de teste consegue registar-se, escolher plano, pagar por um método suportado, ter o pagamento validado e receber acesso correcto.

### Fase 2 — Entrega de aprendizagem
- Inscrição e colocação por nível.
- Agenda e atribuição de professor.
- Sessões/aulas e presenças.
- Materiais, tarefas, avaliação e feedback.
- Progresso visível ao aluno/encarregado.

**Critério de saída:** uma subscrição activa percorre o ciclo completo de aprendizagem e renovação.

### Fase 3 — Operação e gestão
- CRM, suporte, relatórios e automações.
- Controlo de capacidade e conflitos de agenda.
- Gestão de professores e cálculo de aulas realizadas.
- Reconciliação financeira e auditoria.

### Fase 4 — Crescimento
- Mais idiomas e percursos.
- Aplicação móvel/PWA melhorada.
- IA para prática e feedback, com revisão pedagógica.
- Formação corporate e, só após validação, produto white-label B2B.

---

## 10. Divisão de trabalho entre implementação e design

### Engenharia / backend
Responsável por: Supabase, modelo de dados, RLS, autenticação, subscrições, pagamentos, lógica de acesso, APIs, integrações, testes e deploys de preview.

### Claude / design e frontend
Responsável por: sistema visual, navegação, componentes, páginas responsivas, acessibilidade, estados vazios/erro/carregamento, experiência de aluno/professor/admin e consistência de todas as áreas.

### Contrato entre as duas frentes
- Usar a mesma branch de trabalho acordada ou branches separadas com PRs; nunca editar a mesma área em paralelo.
- Não alterar nomes de tabelas, colunas, RPCs ou contratos API sem coordenação com backend.
- Usar dados de demonstração e estados reais de carregamento/erro; não inventar números no dashboard.
- Não remover rotas ou funcionalidades antes de confirmar dependências.
- Não publicar directamente em produção.
- Cada PR deve indicar ficheiros alterados, testes executados, riscos e screenshots.

### Brief de design para Claude

Transformar a aplicação existente AFA Languages numa plataforma SaaS de aprendizagem de línguas. Trabalhar na branch de desenvolvimento indicada pelo responsável técnico. Melhorar toda a experiência, não apenas a página inicial. Organizar interfaces por quatro papéis: visitante, aluno/encarregado, professor e administração. Criar navegação simples e coerente, com áreas de subscrição, aprendizagem, calendário, pagamentos, progresso, gestão de alunos/professores e configurações administrativas. Manter os contratos existentes com Supabase; não criar tabelas, mudar RLS, alterar autenticação ou publicar. Não inventar métricas nem estados. Entregar alterações em PR com screenshots e lista de rotas verificadas.

---

## 11. Fontes de benchmark

- Preply — equipa de liderança e princípios: https://preply.com/en/about-us
- Preply — evolução e escala do marketplace: https://preply.com/en/about-us
- Lingoda — equipa de gestão: https://www.lingoda.com/en/press/
- Duolingo — modelo freemium/subscrição e estratégia de produto, Form 10-K: https://investors.duolingo.com/static-files/f19d76fb-dee4-4f13-96ae-138ebfd0f2d3
- Teachworks — gestão de escolas de línguas: https://www.teachworks.com/language-school-management-software
- LearnCube — software para escolas online: https://www.learncube.com/online-school-software/
- Teach 'n Go — gestão de escolas de línguas: https://www.teachngo.com/solutions/language-school-management-software
- Kiwiversity — créditos, inscrições, pagamentos e renovação: https://www.kiwiversity.com/
- Pesquisa local AFA: `documentos de aplicação/01-pesquisa-mercado-e-concorrencia-afa.md` na branch principal do repositório.

**Nota:** os benchmarks descrevem funcionalidades e estruturas publicamente divulgadas. A arquitectura e o organograma propostos são recomendações para a dimensão e estágio da AFA, não uma reprodução literal das empresas citadas.
