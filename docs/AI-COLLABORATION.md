# Espaço de colaboração — ChatGPT + Claude

## Objectivo
Este repositório é a fonte comum de verdade para o projecto AFA Languages. ChatGPT e Claude podem analisar, propor e implementar alterações, mas trabalham em branches separadas e submetem o resultado para revisão.

## Fonte de verdade
- Código actualmente integrado em `main`.
- Issues e Pull Requests do GitHub para tarefas, decisões e revisão.
- `docs/WORK-QUEUE.md` para o estado resumido das tarefas.
- `docs/HANDOFF-TEMPLATE.md` para passar trabalho entre agentes.

Não assumir que uma conversa privada com um agente representa alterações já existentes no GitHub. Confirmar sempre commits e PRs.

## Divisão de responsabilidades
Qualquer agente pode executar qualquer tarefa atribuída. Para reduzir colisões:
- Um agente é o responsável principal pela implementação de cada tarefa.
- O segundo agente actua preferencialmente como revisor independente.
- Se ambos implementarem, devem usar branches e áreas de ficheiros distintas.
- O responsável deve anunciar no Issue/PR o âmbito e os ficheiros que pretende alterar.

## Ciclo de trabalho
1. Seleccionar/criar um Issue com objectivo e critérios de aceitação.
2. Verificar se existe trabalho relacionado aberto.
3. Criar branch a partir da versão actualizada de `main`.
4. Implementar e testar.
5. Abrir PR em modo normal ou draft, conforme o grau de conclusão.
6. Pedir revisão do outro agente e resolver comentários.
7. Solicitar validação humana.
8. Só depois de autorização, integrar em `main` e tratar da publicação.

## Convenção de nomes
- Branch ChatGPT: `ai/chatgpt/<slug-da-tarefa>`
- Branch Claude: `ai/claude/<slug-da-tarefa>`
- Branch de manutenção: `chore/<slug>`
- Commits: mensagens curtas e específicas, por exemplo `fix: corrigir validação do formulário`.

## Regras para ZIPs
O workflow `.github/workflows/importar-zip-afa-languages.yml` prepara uma auditoria isolada e propõe um PR. O ZIP não é autorização para publicar.
- Reunir todos os ZIPs relevantes antes de escolher uma versão.
- Comparar conteúdos, versões, duplicados e conflitos.
- Se houver mais de um ZIP, exigir selecção explícita da versão correcta.
- Não substituir ficheiros do projecto antes de validar o conteúdo.
- Preservar ZIPs originais e ficheiros não relacionados.
- Rever o PR gerado antes de integrar.

## Limites de produção
- Nenhum agente pode publicar directamente em produção como parte deste fluxo.
- Não alterar segredos, configurações de autenticação, políticas de segurança, pagamentos ou dados reais sem autorização explícita.
- Alterações de base de dados devem incluir migração versionada, análise de impacto e plano de reversão.
- Testar em preview/staging quando disponível; não declarar validação de produção sem a executar.

## Modelo de actualização
No início e no fim de cada tarefa, registar:
- agente responsável;
- Issue/PR e branch;
- objectivo e âmbito;
- ficheiros principais;
- testes executados e resultados;
- riscos/bloqueios;
- próximo passo recomendado.
