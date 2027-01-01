# AFA Languages — Primeira verificação de integração real

**Data:** 1 de Janeiro de 2027  
**Branch:** `saas/afa-platform`  
**Escopo:** leitura do código e consultas somente de leitura ao Supabase. Nenhuma alteração no banco de dados.

## 1. Resultado principal

A base já contém tabelas chamadas `saas_plans` e `subscriptions`, mas **não representam ainda a subscrição individual de um aluno**:

- `subscriptions.organization_id` referencia `organizations.id`.
- `subscriptions.plan_id` referencia `saas_plans.id`.
- Não existe nesta tabela uma coluna de aluno/cliente individual.
- A tabela `subscriptions` tem actualmente 0 registos.
- `saas_plans` tem 3 registos.

Conclusão: estas tabelas modelam a subscrição de uma organização a um plano SaaS, não provam que o aluno tenha subscrição mensal/anual funcional. Não reutilizar esta tabela para facturar alunos sem desenhar e validar o modelo correcto.

## 2. Estado actual confirmado por consulta

| Tabela | Registos | Observação |
|---|---:|---|
| `saas_plans` | 3 | Planos de organização existentes |
| `subscriptions` | 0 | Subscrições de organização; FK para `organizations` |
| `courses` | 3 | Catálogo académico existente |
| `enrollments` | 0 | Inscrições sem registos |
| `payments` | 0 | Pagamentos sem registos |
| `lessons` | 1 | Uma aula |
| `attendance` | 0 | Sem presenças |

## 3. Integração encontrada no frontend

Ficheiros analisados na branch `saas/afa-platform`:

- `app/js/pages.js`: contém páginas CRUD para cursos, inscrições e pagamentos.
- `app/js/dashboard.js`: calcula indicadores a partir de `enrollments`, `payments`, `lessons` e `attendance`.
- `app/js/business.js`: não foram encontradas referências directas a `saas_plans`, `subscriptions`, `payments` ou `enrollments` na pesquisa textual efectuada.
- `app/js/areas-cms.js`: sem referências directas aos fluxos de subscrição/pagamento pesquisados.

### Lacuna concreta

A página de inscrições permite criação/edição apenas para admin. A página de pagamentos também permite registo apenas para admin e descreve explicitamente o processo como manual, sem cobrança automática. A UI existente não demonstra um checkout de subscrição mensal/anual para o aluno.

O CRUD administrativo existente é uma base reutilizável, mas não substitui o fluxo do aluno nem uma máquina de estados de subscrição.

## 4. Modelo de produto recomendado

Separar claramente dois conceitos:

1. **Plano comercial do aluno:** produto educacional mensal/anual, com idioma/curso, modalidade, preço, benefícios e regras de renovação.
2. **Subscrição do aluno:** titular individual, plano escolhido, estado, início/fim do período, renovação, cancelamento e histórico de cobrança.

Antes de criar schema novo, procurar tabelas existentes equivalentes em todo o projecto e verificar funções, políticas e triggers. A tabela `payments` actual está ligada a `enrollments`; decidir se será mantida como livro de pagamentos das inscrições ou adaptada por uma camada de compatibilidade. Não alterar já.

## 5. Bloqueios de segurança observados

A consulta dos Security Advisors devolveu avisos de políticas RLS que permitem acesso ao papel `anon` em várias tabelas, incluindo tabelas sensíveis como `payments`, `profiles`, `enrollments`, `subscriptions` e objectos de Storage. Também foi reportada protecção contra palavras-passe comprometidas desactivada.

**Atenção:** o aviso identifica políticas aplicadas ao papel anónimo; não prova por si só que cada linha esteja exposta, porque é necessário analisar a expressão de cada política e as permissões efectivas. Ainda assim, é um bloqueio para disponibilizar publicamente o portal financeiro. Fazer revisão por tabela e por operação (SELECT/INSERT/UPDATE/DELETE), com testes de papel anónimo, aluno, professor e admin. Não remover políticas em lote.

## 6. Próximos passos de engenharia

1. Inventariar todas as políticas RLS e funções SQL que tocam em perfis, inscrições, pagamentos, planos e subscrições.
2. Mapear todas as rotas e os papéis autorizados no frontend e no banco.
3. Desenhar o modelo de subscrição individual e o processo de pagamento manual antes de qualquer migration.
4. Implementar primeiro em preview e testar o ciclo com contas de teste.
5. Só depois integrar a camada visual de Claude.

**Estado:** verificação de leitura concluída; nenhuma migration, alteração de dados ou publicação foi executada.
