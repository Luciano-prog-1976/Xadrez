# pr-triage — README

Descrição
- Automação simples para triagem inicial de Pull Requests. O agente aplica labels e adiciona um comentário com itens a corrigir.

Instalação e uso
1. O workflow já criado em `.github/workflows/pr-triage.yml` executa o script quando um PR é aberto/atualizado.
2. O workflow usa o `GITHUB_TOKEN` automaticamente fornecido pelo Actions — nenhuma ação extra é necessária para permissões básicas de label e comentários.

Configuração
- Edite `pr-triage.config.json` para mudar os nomes das labels usadas pelo agente.

Verificando o CI
- O script tenta consultar o status combinado do commit (`/commits/{sha}/status`). Se o estado for `failure`/`error` aplicará a label `ci-failed`; se `pending`, aplicará `ci-pending`.

Teste local
1. Gere um payload de evento PR (p. ex. copiando um JSON de um evento real) e salve como `event.json`.
2. Execute localmente (Node 18+):

```bash
export GITHUB_EVENT_PATH=$(pwd)/event.json
export GITHUB_REPOSITORY=owner/repo
export GITHUB_TOKEN=ghp_xxx   # token de teste com permissões
node ./scripts/pr-triage.js
```

Observações de segurança
- Use apenas tokens com permissões mínimas necessárias; em repositórios públicos o `GITHUB_TOKEN` do Actions é suficiente para operações básicas.
- Revise as labels configuradas para evitar conflitos com automações existentes.
