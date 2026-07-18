const fs = require('fs');

const eventPath = process.env.GITHUB_EVENT_PATH;
const token = process.env.GITHUB_TOKEN;
const repo = process.env.GITHUB_REPOSITORY;

if (!eventPath) {
  console.error('GITHUB_EVENT_PATH not set. This script should run in GitHub Actions.');
  process.exit(1);
}
if (!token) {
  console.error('GITHUB_TOKEN not set.');
  process.exit(1);
}
if (!repo) {
  console.error('GITHUB_REPOSITORY not set.');
  process.exit(1);
}

const event = JSON.parse(fs.readFileSync(eventPath, 'utf8'));
const pr = event.pull_request;
if (!pr) {
  console.log('No pull_request found in event payload; exiting.');
  process.exit(0);
}

const [owner, repoName] = repo.split('/');
const prNumber = pr.number;
const sha = (pr.head && pr.head.sha) || (pr.pull_request && pr.pull_request.head && pr.pull_request.head.sha) || null;

const headers = {
  'Authorization': `Bearer ${token}`,
  'Accept': 'application/vnd.github+json',
  'User-Agent': 'pr-triage-agent'
};

async function api(path, opts = {}) {
  const url = `https://api.github.com${path}`;
  const res = await fetch(url, { headers, ...opts });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch (e) { json = text; }
  if (!res.ok) throw new Error(`${res.status} ${text}`);
  return json;
}

function loadConfig() {
  const defaults = {
    labels: {
      needsDescription: 'needs-description',
      needsTests: 'needs-tests',
      ready: 'ready-for-review',
      draft: 'draft',
      ciFailed: 'ci-failed',
      ciPending: 'ci-pending'
    }
  };
  try {
    const raw = fs.readFileSync('./pr-triage.config.json', 'utf8');
    const cfg = JSON.parse(raw);
    return Object.assign({}, defaults, cfg);
  } catch (e) {
    return defaults;
  }
}

const config = loadConfig();

(async () => {
  try {
    const prDetails = await api(`/repos/${owner}/${repoName}/pulls/${prNumber}`);
    const body = (prDetails.body || '').trim();
    const files = await api(`/repos/${owner}/${repoName}/pulls/${prNumber}/files?per_page=100`);

    const changedFiles = (files || []).map(f => f.filename || '');
    const hasTests = changedFiles.some(fn => /(^|\/)(test|spec|__tests__)\b|\.spec\.|\.test\./i.test(fn)) || /test(s)?/i.test(body);
    const isDraft = !!prDetails.draft;

    const labels = [];
    const issues = [];

    if (!body || body.length < 40) {
      labels.push(config.labels.needsDescription);
      issues.push('Descrição do PR ausente ou muito curta. Inclua resumo e passos para testar.');
    }

    if (!hasTests && !isDraft) {
      labels.push(config.labels.needsTests);
      issues.push('Parece não haver testes relacionados às mudanças. Considere adicionar testes.');
    }

    if (isDraft) {
      labels.push(config.labels.draft);
    }

    // Check CI status for the head SHA if available
    if (sha) {
      try {
        const status = await api(`/repos/${owner}/${repoName}/commits/${sha}/status`);
        const state = (status && status.state) || null; // success, pending, failure
        if (state === 'failure' || state === 'error') {
          labels.push(config.labels.ciFailed);
          issues.push('CI falhou para o commit mais recente. Verifique logs e corrija.');
        } else if (state === 'pending') {
          labels.push(config.labels.ciPending);
          issues.push('CI ainda pendente para o commit mais recente. Aguarde resultados.');
        }
      } catch (e) {
        // ignore CI check failure but log it
        console.warn('Não foi possível obter status do CI:', e.message || e);
      }
    }

    if (labels.length === 0) labels.push(config.labels.ready);

    // Apply labels (issues API) and post a comment
    await api(`/repos/${owner}/${repoName}/issues/${prNumber}/labels`, {
      method: 'POST',
      body: JSON.stringify({ labels })
    });

    const summary = issues.length === 0 ? 'Pronto para revisão' : 'Triagem inicial encontrou pontos a ajustar';
    const commentLines = [];
    commentLines.push(`**PR Triage:** ${summary}`);
    if (issues.length) {
      commentLines.push('\n**Itens a corrigir:**');
      issues.forEach((it, i) => commentLines.push(`${i+1}. ${it}`));
    }
    commentLines.push('\n**Labels aplicados:** ' + labels.join(', '));
    commentLines.push('\n*Mensagem gerada automaticamente pelo agente `pr-triage`.*');

    await api(`/repos/${owner}/${repoName}/issues/${prNumber}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body: commentLines.join('\n') })
    });

    console.log('Triagem concluída:', { pr: prNumber, labels, summary });
  } catch (err) {
    console.error('Erro durante triagem:', err.message || err);
    process.exit(1);
  }
})();
