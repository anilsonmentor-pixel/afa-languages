# Regras de trabalho para agentes de IA

Estas regras aplicam-se a qualquer agente de IA que trabalhe neste repositório, incluindo ChatGPT e Claude.

## Segurança e integridade
- Nunca trabalhar directamente na branch `main`; criar uma branch própria por tarefa.
- Nunca fazer push forçado, apagar branches, reescrever histórico ou substituir ficheiros sem necessidade demonstrada.
- Não publicar/deployar automaticamente. A integração em `main` e a publicação exigem validação e autorização humana.
- Não alterar dados reais, tabelas, políticas ou migrações do Supabase sem pedido explícito e plano de reversão.
- Nunca ler, imprimir, copiar ou incluir segredos. Não adicionar `.env`, tokens, chaves API, credenciais ou dados pessoais ao Git.
- Preservar funcionalidades e dados existentes. Não remover código apenas por parecer antigo: rastrear utilização e dependências primeiro.

## Processo obrigatório
1. Ler este ficheiro e `docs/AI-COLLABORATION.md`.
2. Consultar `docs/WORK-QUEUE.md` e verificar branches/PRs em curso antes de começar.
3. Definir o âmbito exacto e os ficheiros que serão afectados.
4. Criar uma branch exclusiva: `ai/chatgpt/<tarefa>` ou `ai/claude/<tarefa>`.
5. Inspeccionar o código relacionado antes de editar; evitar refactorizações fora do âmbito.
6. Implementar em alterações pequenas e coerentes.
7. Executar testes e verificações disponíveis; nunca afirmar que algo passou sem executar.
8. Abrir Pull Request com resumo, ficheiros alterados, testes, riscos e passos de validação.
9. Actualizar o registo de trabalho e deixar um handoff claro para o outro agente.

## Coordenação
- Não editar simultaneamente o mesmo ficheiro em branches diferentes sem acordo.
- Antes de começar, verificar PRs e commits recentes do outro agente.
- Se houver conflito, parar e comunicar; não resolver apagando o trabalho alheio.
- O outro agente pode rever e comentar, mas não deve integrar o PR do colega sem autorização humana.
- Uma tarefa só fica concluída depois de revisão humana e validação no ambiente pretendido.

## Critérios de qualidade
- Respeitar a arquitectura e convenções existentes.
- Preferir a alteração mínima que resolva o problema.
- Incluir tratamento de erros, estados vazios e acessibilidade quando aplicável.
- Actualizar documentação e testes quando o comportamento mudar.
- Distinguir claramente factos verificados, hipóteses e limitações.
