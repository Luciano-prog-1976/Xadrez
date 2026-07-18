# Guia de navegação do projeto

Este repositório contém um jogo de xadrez executado diretamente no navegador com HTML, CSS e JavaScript. Não há etapa de compilação nem sistema de módulos: os scripts são carregados em ordem pelos arquivos HTML e compartilham estado por variáveis globais e propriedades de `window`.

## Pontos de entrada

- `core/index.html`: versão principal e mais completa do jogo. Carrega os arquivos com sufixo `promo_hotfix` e a IA baseada em Stockfish.
- `core/index1.html`: versão alternativa/simplificada. Usa `main1.js`, `sliding-move1.js` e `AI/IA_simple.js`.

Ao alterar um ponto de entrada, preserve a ordem geral dos scripts:

1. regras das peças em `rules/`;
2. controlador principal em `core/`;
3. movimentação e animações em `core/`;
4. implementação da IA em `AI/`.

Os caminhos declarados nos HTMLs são relativos à pasta `core/`. Por exemplo, estilos usam `../UI/`, regras usam `../rules/` e IAs usam `../AI/`.

## Estrutura de pastas

- `core/`: páginas HTML, estado principal da partida, renderização, interação do usuário, histórico, promoção, análise e aplicação animada dos movimentos.
- `rules/`: validação dos movimentos e ataques de peões, torres, cavalos, bispos, rainha e rei. `rei.js` também trata roque, xeque e xeque-mate.
- `AI/`: adversários controlados pelo computador. `IA_stockfish.promo_hotfix.js` integra o jogo ao Web Worker `stockfish.js`; `IA_simple.js` implementa a alternativa sem Stockfish.
- `UI/`: estilos gerais e mapeamento das classes das peças para os SVGs.
- `cburnett/`: imagens SVG do conjunto de peças usado pela interface.
- `ready-made-piece-kits/`: recursos e scripts auxiliares para outros conjuntos visuais de peças.
- `archive/`: versões antigas e experimentais. Consulte para referência histórica, mas não faça correções ali a menos que a tarefa peça explicitamente.
- `tests/`: configuração inicial do Playwright. Os testes atuais são exemplos do próprio Playwright e ainda não cobrem o jogo.
- `playwright-report/` e `test-results/`: artefatos gerados por testes; não são código-fonte.

## Arquivos ativos da versão principal

- `core/main.promo_hotfix.js`: fonte principal do estado e do fluxo do jogo. Mantém tabuleiro, turno, modos de jogo, histórico, promoção, revisão e controles da interface.
- `core/sliding-move.promo_hotfix.js`: aplicação e animação de movimentos, capturas, roque, en passant, promoção e pilhas de desfazer/refazer.
- `AI/IA_stockfish.promo_hotfix.js`: comunicação com o motor, escolha de jogadas, dicas e análise.
- `AI/stockfish.js`: motor executado como Web Worker; é um arquivo gerado/de terceiros e não deve ser editado manualmente em mudanças comuns.
- `UI/style.css`: layout e aparência geral.
- `UI/pieces_cburnett.css`: caminhos dos SVGs em `cburnett/`, resolvidos relativamente à pasta `UI/`.

## Convenções importantes

- As peças brancas são letras maiúsculas (`P`, `R`, `N`, `B`, `Q`, `K`) e as pretas são minúsculas.
- O tabuleiro é uma matriz 8 × 8. Linhas e colunas são índices de `0` a `7`.
- Muitos componentes leem e escrevem `window.board`, `window.currentTurn`, `window.moveHistory`, `window.applyMove` e outras propriedades globais. Ao renomear uma função ou estado, pesquise todos os usos no repositório.
- As regras recebem frequentemente um `boardState`; preserve esse parâmetro para permitir simulações sem alterar o tabuleiro visível.
- Evite duplicar lógica de movimento entre `main` e `sliding-move`. Antes de modificar, localize qual função é exposta por último em `window`, pois ela pode substituir uma implementação anterior.
- Não mova arquivos sem atualizar também referências nos HTMLs, URLs em CSS e caminhos usados por `new Worker(...)`.
- Trate arquivos em `archive/` como somente leitura por padrão.

## Como executar e verificar

Sirva a raiz do repositório por HTTP e abra `core/index.html`. O uso de um servidor local é preferível a abrir o HTML via `file://`, especialmente por causa do Web Worker do Stockfish.

Exemplo, caso Python esteja instalado:

```powershell
python -m http.server 8000
```

Depois acesse `http://localhost:8000/core/index.html`.

Para uma alteração no jogo, verifique pelo menos:

- carregamento sem erros 404 ou exceções no console;
- movimentos legais e rejeição dos ilegais;
- alternância de turno;
- capturas, roque, en passant e promoção quando relacionados à mudança;
- resposta da IA e funcionamento de dica/desfazer;
- exibição correta das peças e do layout.

O projeto possui Playwright instalado, mas `package.json` ainda não define scripts e `tests/example.spec.js` testa o site do Playwright, não este jogo. Não considere essa suíte evidência de funcionamento do xadrez até que testes locais específicos sejam adicionados.

## Estratégia para alterações

1. Identifique qual página (`index.html` ou `index1.html`) apresenta o problema.
2. Confirme no HTML quais variantes de `main`, `sliding-move` e IA estão realmente carregadas.
3. Pesquise referências globais relacionadas antes de editar.
4. Faça a menor alteração possível nos arquivos ativos; não replique automaticamente a mudança nas versões de `archive/`.
5. Teste a página servida por HTTP e observe o console e a aba de rede.
