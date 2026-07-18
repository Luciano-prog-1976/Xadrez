# pr-triage — Instruções e templates

Descrição
- Agente para triagem inicial de Pull Requests: verifica presença de descrição, checklist de testes, status do CI (se informado), e sugere labels e reviewers.

Como funciona
- Entrada: título, descrição, lista de commits, checks/CI status (quando disponível) e arquivos modificados.
- Saída: estrutura JSON curta conforme `pr-triage.agent.md` (summary, issues, labels, reviewers, comment).

Checklist de triagem (exemplos que o agente verifica)
- Descrição presente e clara
- Passos para testar/localizar mudanças
- Mudanças pequenas agrupadas em um PR (se aplicável)
- CI e linters passando
- Testes adicionados/atualizados quando necessário

Templates

Prompt para triagem automática (exemplo):
"Analise este PR. Retorne um objeto com `summary`, `issues`, `labels`, `reviewers` e `comment`. Verifique descrição, existência de testes, arquivos alterados que afetam UI/logic, e status do CI." 

Exemplo de `comment` gerado:
"Obrigado pelo PR! Observações iniciais: 1) Falta passos de teste na descrição; 2) CI falhou em `unit-tests`; por favor verifique. Recomendo adicionar label `needs-tests` e atribuir `@core-team` como reviewer."

Uso recomendado
- Colocar este agente no repositório permite padronizar mensagens e reduzir trabalho manual.
- Revisar e adaptar labels (`needs-tests`, `needs-rebase`, `docs-needed`) conforme fluxo do projeto.

Próximos passos que posso fazer
- Integrar este agente a um pipeline de automações (GitHub Actions) para rodar na abertura de PRs.
- Gerar um `copilot-instructions.md` simplificado para rodar localmente.
