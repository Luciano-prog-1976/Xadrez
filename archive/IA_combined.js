/*
  IA_combined.js

  Esta versão da IA combina os pontos fortes de IA.js e IA_upgrade_v3_compat.js.
  - Usa um livro de aberturas simples baseado na implementação original (Ruy Lopez).
  - Suporta vários níveis de dificuldade: aleatório (1), guloso (2) e busca
    minimax com poda alfa‑beta (níveis 3 e 4).
  - Avalia posições utilizando as tabelas de valores de casas (PST) da IA
    original, juntamente com heurísticas de finais e penalidade para peças
    desprotegidas da versão upgrade.
  - Utiliza quiescence search para evitar o efeito horizonte em lances de
    captura e cheques.
  - Tenta ser compatível com o projecto existente: se existir uma função
    global `applyMove`, ela será utilizada para aplicar o lance escolhido e
    actualizar a interface; caso contrário, actualiza `currentBoard`
    directamente.

  Para utilizar esta IA, inclua este arquivo após main.js no seu index.html
  e antes de qualquer outra IA. Certifique‑se de que `main.js` expõe
  `currentBoard`, `currentTurn` e `moveHistory` (caso utilize o livro).
*/

(function (global) {
  const IA = {};

  // -------------------- Constantes e Tablas de Avaliação --------------------
  // Valores das peças. Caso existam globalmente, utiliza essas definições.
  const pieceValues =
    typeof global.pieceValues !== 'undefined'
      ? global.pieceValues
      : {
          p: 100,
          n: 320,
          b: 330,
          r: 500,
          q: 900,
          k: 20000,
          P: 100,
          N: 320,
          B: 330,
          R: 500,
          Q: 900,
          K: 20000,
        };

  // Tabelas de valores de casas (Piece Square Tables) para cada peça.  Estas
  // tabelas dão pequenas bonificações ou penalidades com base na casa em que a
  // peça se encontra. Os valores foram simplificados a partir da IA original.
  const pawnPST = [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5, 5, 10, 25, 25, 10, 5, 5],
    [0, 0, 0, 20, 20, 0, 0, 0],
    [5, -5, -10, 0, 0, -10, -5, 5],
    [5, 10, 10, -20, -20, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ];

  const knightPST = [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 0, 0, 0, -20, -40],
    [-30, 0, 10, 15, 15, 10, 0, -30],
    [-30, 5, 15, 20, 20, 15, 5, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30],
    [-30, 5, 10, 15, 15, 10, 5, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50],
  ];

  const bishopPST = [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 10, 10, 5, 0, -10],
    [-10, 5, 5, 10, 10, 5, 5, -10],
    [-10, 0, 10, 10, 10, 10, 0, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 5, 0, 0, 0, 0, 5, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20],
  ];

  const rookPST = [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [5, 10, 10, 10, 10, 10, 10, 5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [0, 0, 0, 5, 5, 0, 0, 0],
  ];

  const queenPST = [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 5, 5, 5, 0, -10],
    [-5, 0, 5, 5, 5, 5, 0, -5],
    [0, 0, 5, 5, 5, 5, 0, -5],
    [-10, 5, 5, 5, 5, 5, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20],
  ];

  const kingPST = [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 30, 10, 0, 0, 10, 30, 20],
  ];

  // Tabela do rei para o final do jogo (mais ativo no centro).
  const kingPSTEndgame = [
    [-50, -40, -30, -20, -20, -30, -40, -50],
    [-30, -20, -10, 0, 0, -10, -20, -30],
    [-30, -10, 20, 30, 30, 20, -10, -30],
    [-30, -10, 30, 40, 40, 30, -10, -30],
    [-30, -10, 30, 40, 40, 30, -10, -30],
    [-30, -10, 20, 30, 30, 20, -10, -30],
    [-30, -30, 0, 0, 0, 0, -30, -30],
    [-50, -30, -30, -30, -30, -30, -30, -50],
  ];

  // -------------------------------------------------------------------------
  // Funções utilitárias e fallbacks. Muitos destes métodos são adaptações do
  // IA_upgrade_v3_compat.js, com pequenas alterações para tornar a IA mais
  // auto‑contida. Sempre que o projecto expuser uma função equivalente (como
  // generateAllLegalMoves ou isLegalMove) utilizamos essa implementação; caso
  // contrário, fornecemos uma alternativa básica.

  const hasFn = (name) => typeof global[name] === 'function';

  // Cria uma cópia profunda do tabuleiro 8x8, preservando valores undefined.
  const deepCopyBoard = hasFn('deepCopyBoard')
    ? global.deepCopyBoard
    : function (board) {
        if (!board) return board;
        const copy = new Array(8);
        for (let r = 0; r < 8; r++) {
          copy[r] = new Array(8);
          for (let c = 0; c < 8; c++) {
            const cell = board[r][c];
            copy[r][c] = cell === undefined ? undefined : cell;
          }
        }
        return copy;
      };

  // Garante que killerMoves tenha ao menos 64 níveis (até profundidade 64).  Esta
  // estrutura é utilizada pela poda alfa‑beta para priorizar lances que já
  // causaram cortes. Se já existir uma definição global, utiliza-a.
  const killerMoves =
    typeof global.killerMoves !== 'undefined'
      ? global.killerMoves
      : Array(64)
          .fill(null)
          .map(() => [null, null]);

  // Compara dois objetos de movimento.
  function areMovesEqual(a, b) {
    if (!a || !b) return false;
    return (
      a.from &&
      b.from &&
      a.to &&
      b.to &&
      a.from.row === b.from.row &&
      a.from.col === b.from.col &&
      a.to.row === b.to.row &&
      a.to.col === b.to.col &&
      a.piece === b.piece
    );
  }

  // Função fallback para detectar se o rei está em cheque.  Caso exista uma
  // implementação global, ela será utilizada. Se não, retornamos false.
  const isKingUnderAttack = hasFn('isKingUnderAttack')
    ? global.isKingUnderAttack
    : function () {
        return false;
      };

  // Procura a posição do rei no tabuleiro.  Se o projecto já definir findKing,
  // utiliza-o; senão, percorre o tabuleiro manualmente.
  const findKing = hasFn('findKing')
    ? global.findKing
    : function (color, board) {
        const target = color === 'white' ? 'K' : 'k';
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p === target) return { row: r, col: c };
          }
        }
        return null;
      };

  // Fallback simples: determina se um movimento é uma captura.
  const isCaptureMove = hasFn('isCaptureMove')
    ? global.isCaptureMove
    : function (move, board) {
        return !!(board && board[move.to.row][move.to.col]);
      };

  // Geração de todos os movimentos legais para uma cor.  Se existir
  // generateAllLegalMoves no projecto, utiliza-o. Caso contrário, utiliza
  // isLegalMove para gerar todos os movimentos possíveis de cada peça.  Esta
  // implementação é deliberadamente simples; ela itera por todas as casas do
  // tabuleiro e testa isLegalMove para cada destino.
  let useFallbackGen = false;
  const generateAllLegalMoves = hasFn('generateAllLegalMoves')
    ? global.generateAllLegalMoves
    : (function () {
        if (hasFn('isLegalMove')) {
          useFallbackGen = true;
          return function (color, board) {
            const moves = [];
            if (!board) return moves;
            const isBlack = (p) => p && p === p.toLowerCase();
            const isWhite = (p) => p && p === p.toUpperCase();
            for (let fromRow = 0; fromRow < 8; fromRow++) {
              for (let fromCol = 0; fromCol < 8; fromCol++) {
                const piece = board[fromRow][fromCol];
                if (!piece) continue;
                if (color === 'black' && !isBlack(piece)) continue;
                if (color === 'white' && !isWhite(piece)) continue;
                for (let toRow = 0; toRow < 8; toRow++) {
                  for (let toCol = 0; toCol < 8; toCol++) {
                    if (fromRow === toRow && fromCol === toCol) continue;
                    try {
                      if (
                        global.isLegalMove(
                          piece,
                          fromRow,
                          fromCol,
                          toRow,
                          toCol,
                          board
                        )
                      ) {
                        let promotion = undefined;
                        const lower = piece.toLowerCase();
                        if (
                          lower === 'p' &&
                          ((color === 'white' && toRow === 0) || (color === 'black' && toRow === 7))
                        ) {
                          promotion = color === 'white' ? 'Q' : 'q';
                        }
                        moves.push({
                          from: { row: fromRow, col: fromCol },
                          to: { row: toRow, col: toCol },
                          piece: piece,
                          promotion,
                        });
                      }
                    } catch (e) {
                      // ignora excepções de isLegalMove
                    }
                  }
                }
              }
            }
            return moves;
          };
        } else {
          console.warn(
            'IA_combined: generateAllLegalMoves/isLegalMove não encontradas — exponha uma delas no global. Sem isso a IA não pode gerar lances.'
          );
          return function () {
            return [];
          };
        }
      })();

  // Se o projecto não definir generateAllLegalMoves globalmente, expõe a nossa
  // implementação para que funções como isCheckmate (em rei.js) possam usá‑la.
  if (typeof global.generateAllLegalMoves === 'undefined') {
    global.generateAllLegalMoves = generateAllLegalMoves;
  }

  // ---------------------- Avaliação de Posições ----------------------------
  /**
   * Gera um mapa de ataque para uma cor.  Cada entrada do mapa indica
   * quantas peças daquela cor atacam uma determinada casa.  Avanço de
   * peões não conta como ataque.
   */
  function generateAttackMap(board, color) {
    const attackMap = new Map();
    const moves = generateAllLegalMoves(color, board);
    for (const move of moves) {
      const pieceType = move.piece.toLowerCase();
      // Movimento de peão que avança na mesma coluna não conta como ataque
      if (pieceType === 'p' && move.to.col === move.from.col) continue;
      const key = `${move.to.row},${move.to.col}`;
      attackMap.set(key, (attackMap.get(key) || 0) + 1);
    }
    return attackMap;
  }

  /**
   * Calcula uma pontuação base de material e posição estática.  Utiliza as
   * tabelas PST definidas acima.  Para as pretas, o índice da linha é
   * invertido (espelhado), de modo a reutilizar as tabelas definidas para as
   * brancas.
   */
  function evaluateBoard(board) {
    let totalScore = 0;
    // Determina a fase do jogo pela contagem de peças; uma contagem baixa
    // indica final.
    let pieceCount = 0;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col];
        if (piece) pieceCount++;
      }
    }
    const isEndgame = pieceCount < 12;
    const whiteAttackMap = generateAttackMap(board, 'white');
    const blackAttackMap = generateAttackMap(board, 'black');
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const piece = board[row][col];
        if (!piece) continue;
        totalScore += pieceValues[piece] || 0;
        const isWhite = piece === piece.toUpperCase();
        const type = piece.toLowerCase();
        let pst;
        if (type === 'k' && isEndgame) {
          pst = kingPSTEndgame;
        } else {
          switch (type) {
            case 'p':
              pst = pawnPST;
              break;
            case 'n':
              pst = knightPST;
              break;
            case 'b':
              pst = bishopPST;
              break;
            case 'r':
              pst = rookPST;
              break;
            case 'q':
              pst = queenPST;
              break;
            case 'k':
              pst = kingPST;
              break;
          }
        }
        if (pst) {
          // Para as pretas, inverte-se o índice da linha para usar a mesma PST.
          const rowIndex = isWhite ? row : 7 - row;
          totalScore += (isWhite ? 1 : -1) * pst[rowIndex][col];
        }
      }
    }
    // Bônus por atacar o anel do rei inimigo (incentiva o ataque) e
    // penalidade se o nosso rei estiver sob ataque.
    const wk = findKing('white', board);
    const bk = findKing('black', board);
    if (wk) {
      const ring = [
        [-1, -1],
        [-1, 0],
        [-1, 1],
        [0, -1],
        [0, 1],
        [1, -1],
        [1, 0],
        [1, 1],
      ];
      for (const off of ring) {
        const key = `${wk.row + off[0]},${wk.col + off[1]}`;
        const attackers = blackAttackMap.get(key) || 0;
        totalScore -= attackers * 15;
      }
    }
    if (bk) {
      const ring = [
        [-1, -1],
        [-1, 0],
        [-1, 1],
        [0, -1],
        [0, 1],
        [1, -1],
        [1, 0],
        [1, 1],
      ];
      for (const off of ring) {
        const key = `${bk.row + off[0]},${bk.col + off[1]}`;
        const attackers = whiteAttackMap.get(key) || 0;
        totalScore += attackers * 15;
      }
    }
    // Bônus modesto para peças menores que atacam o centro expandido
    const centerRows = [2, 3, 4, 5];
    const centerCols = [2, 3, 4, 5];
    for (const [key, count] of blackAttackMap.entries()) {
      const [r, c] = key.split(',').map(Number);
      if (centerRows.includes(r) && centerCols.includes(c)) {
        totalScore -= count * 5;
      }
    }
    for (const [key, count] of whiteAttackMap.entries()) {
      const [r, c] = key.split(',').map(Number);
      if (centerRows.includes(r) && centerCols.includes(c)) {
        totalScore += count * 5;
      }
    }
    // Penalidade se as pretas já rocaram (prefere atrasar para ataque) —
    // reutiliza a flag global se existir.  Caso contrário, ignora.
    if (typeof global.blackHasCastled !== 'undefined' && global.blackHasCastled) {
      totalScore -= 50;
    }
    return totalScore;
  }

  /**
   * Heurística de finais baseada no IA_upgrade_v3: tenta aproximar rei + torre
   * ou rei + dama do rei inimigo e pontua alinhamentos favoráveis.  Se as
   * pretas tiverem uma peça maior (torre ou rainha) e as brancas tiverem
   * apenas o rei, aproxima o rei preto do rei branco e pontua se torre ou
   * rainha alinham com o rei inimigo.
   */
  function endgameHeuristic(board) {
    let score = 0;
    const blackPieces = [];
    const whitePieces = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        if (p === p.toLowerCase()) blackPieces.push({ p, r, c });
        else whitePieces.push({ p, r, c });
      }
    }
    const blackHasMajor = blackPieces.some((x) => {
      const t = x.p.toLowerCase();
      return t === 'r' || t === 'q';
    });
    const onlyWhiteKing = whitePieces.every((x) => x.p.toLowerCase() === 'k');
    if (blackHasMajor && onlyWhiteKing) {
      const bk = findKing('black', board);
      const wk = findKing('white', board);
      if (bk && wk) {
        const dist = Math.abs(bk.row - wk.row) + Math.abs(bk.col - wk.col);
        score += Math.max(0, 100 - dist * 10);
        for (const bp of blackPieces) {
          const t = bp.p.toLowerCase();
          if (t === 'r' || t === 'q') {
            if (bp.r === wk.row || bp.c === wk.col) {
              score += t === 'r' ? 150 : 220;
            }
          }
        }
      }
    }
    return score;
  }

  /**
   * Penaliza peças desprotegidas (penduradas).  Para cada casa, verifica
   * quantos atacantes e defensores existem; se houver mais atacantes que
   * defensores, aplica uma penalidade proporcional ao valor da peça e à
   * diferença de atacantes e defensores.  Peças brancas geram penalidades
   * negativas (pois as brancas são o adversário), enquanto pretas geram
   * positivas (desejamos evitar pendurar nossas peças).  A rainha recebe
   * penalidade extra.
   */
  function hangingPenalty(board) {
    const wMap = generateAttackMap(board, 'white');
    const bMap = generateAttackMap(board, 'black');
    let penalty = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const isWhite = p === p.toUpperCase();
        const key = `${r},${c}`;
        const attackers = isWhite ? bMap.get(key) || 0 : wMap.get(key) || 0;
        const defenders = isWhite ? wMap.get(key) || 0 : bMap.get(key) || 0;
        if (attackers > defenders) {
          const val = Math.abs(pieceValues[p] || 0);
          const pen = Math.max(40, Math.floor(val * (attackers - defenders) * 0.45));
          const extra = p.toLowerCase() === 'q' ? 200 : 0;
          // Se a peça pendurada for branca, isso é bom para as pretas (IA),
          // portanto subtraímos a penalidade para diminuir a avaliação.  Se a
          // peça pendurada for preta, isso é ruim para a IA, então somamos a
          // penalidade para aumentar a avaliação e desencorajar tal posição.
          penalty += isWhite ? -(pen + extra) : (pen + extra);
        }
      }
    }
    return penalty;
  }

  /**
   * Combina as várias heurísticas para produzir uma avaliação final.  A
   * pontuação é tal que valores mais baixos favorecem as pretas (IA) e
   * valores mais altos favorecem as brancas.
   */
  function combinedEvaluate(board) {
    return (
      evaluateBoard(board) +
      endgameHeuristic(board) +
      hangingPenalty(board) +
      developmentPenalty(board)
    );
  }

  /**
   * Penaliza a falta de desenvolvimento das peças menores nos primeiros lances.
   * Quando uma cor mantém os cavalos e bispos nas casas iniciais e não
   * realiza o roque, essa função adiciona uma penalidade proporcional.  A
   * penalidade é aplicada de forma que valores positivos sejam piores para
   * as pretas e valores negativos sejam piores para as brancas.
   */
  function developmentPenalty(board) {
    // Se a contagem de meio‑lances não estiver disponível ou o jogo já
    // avançou além das aberturas (ply > 10), não aplica penalidade.
    const currentPly = typeof global.ply !== 'undefined' ? global.ply : typeof window !== 'undefined' ? window.ply : 0;
    if (currentPly > 10) return 0;
    let penalty = 0;
    // Verifica peças menores nas posições iniciais para pretas
    // Pretas: cavalos em b8 (0,1) e g8 (0,6); bispos em c8 (0,2) e f8 (0,5); rei em e8 (0,4)
    if (board[0][1] === 'n') penalty += 15;
    if (board[0][6] === 'n') penalty += 15;
    if (board[0][2] === 'b') penalty += 12;
    if (board[0][5] === 'b') penalty += 12;
    if (board[0][4] === 'k') penalty += 20;
    // Penalidade análoga para brancas: cavalos em b1 (7,1) e g1 (7,6); bispos em c1 (7,2) e f1 (7,5); rei em e1 (7,4)
    let penaltyWhite = 0;
    if (board[7][1] === 'N') penaltyWhite += 15;
    if (board[7][6] === 'N') penaltyWhite += 15;
    if (board[7][2] === 'B') penaltyWhite += 12;
    if (board[7][5] === 'B') penaltyWhite += 12;
    if (board[7][4] === 'K') penaltyWhite += 20;
    // Convertemos a penalidade das brancas em negativa (benefício para as pretas)
    penalty -= penaltyWhite;
    return penalty;
  }

  // -------------------- Ordenação de Movimentos ----------------------------
  /**
   * Ordena uma lista de lances para priorizar capturas, cheques e lances
   * identificados anteriormente como "killer moves".  Esta ordenação melhora
   * a eficiência da poda alfa‑beta.
   *
   * @param {Array<object>} moves - Lista de lances possíveis
   * @param {Array<Array<string>>} board - Tabuleiro atual
   * @param {number} depth - Profundidade actual da busca (usada para killer moves)
   * @returns {Array<object>} Lista de lances ordenada
   */
function orderMoves(moves, board, depth) {
  const scored = moves.map((mv) => {
    let score = 0;
    const target = board[mv.to.row][mv.to.col];
    // descobre a cor (baseado na peça do lance)
    const color = mv.piece === mv.piece.toLowerCase() ? 'black' : 'white';

    // 1. Capturas têm prioridade
    if (target !== undefined && target !== null) {
      const valT = pieceValues[target] || 0;
      const valA = pieceValues[mv.piece] || 0;
      score = 1000 + (valT - valA);
    } else {
      // 2. Killer moves (salvos de ramos anteriores) ganham prioridade
      if (
        killerMoves[depth] &&
        killerMoves[depth][0] &&
        areMovesEqual(mv, killerMoves[depth][0])
      ) {
        score = 300;
      } else if (
        killerMoves[depth] &&
        killerMoves[depth][1] &&
        areMovesEqual(mv, killerMoves[depth][1])
      ) {
        score = 250;
      }
    }

    // 3. Bónus se o lance der cheque
    try {
      if (doesMoveGiveCheck(mv, board, color)) score += 800;
    } catch (e) {}

    // 4. Penalização se o lance pendurar a peça (using isMoveHanging)
    try {
      if (mv.piece.toLowerCase() === 'q' && isMoveHanging(mv, board, color)) {
        score -= 2000;
      } else if (isMoveHanging(mv, board, color)) {
        score -= 600;
      }
    } catch (e) {}

    // 5. Patch B – despriorização de rei/torre/rainha cedo na partida
    // Calcula o número actual de meios‑lances
    let currentPly = 0;
    if (typeof global.ply === 'number') {
      currentPly = global.ply;
    } else if (typeof window !== 'undefined' && typeof window.ply === 'number') {
      currentPly = window.ply;
    }
    // se for cedo (antes do 20º meio‑lance) e não for captura...
    if (currentPly < 20 && target === undefined) {
      const pieceLower = mv.piece.toLowerCase();
      // vê se o lance dá cheque (não penalizar se for cheque)
      const givesCheck = (() => {
        try {
          return doesMoveGiveCheck(mv, board, color);
        } catch (e) {
          return false;
        }
      })();
      if (!givesCheck) {
        // penaliza rainha ou torre que saem sem capturar
        if (pieceLower === 'q') score -= 1500;
        if (pieceLower === 'r') score -= 2000;
        // penaliza rei a mover‑se sem ser roque (move horizontal de duas casas)
        if (pieceLower === 'k') {
          const isCastling =
            Math.abs(mv.to.col - mv.from.col) === 2 && mv.to.row === mv.from.row;
          if (!isCastling) score -= 2500;
        }
      }
    }

    return { move: mv, score };
  });

  // Ordena do maior score para o menor
  scored.sort((a, b) => b.score - a.score);
  return scored.map((x) => x.move);
}


  // ---------- Heurísticas auxiliares para ordenação -----------------------
  /**
   * Verifica se um lance coloca o rei adversário em cheque.  Esta função
   * delega para a implementação global, se existir; caso contrário,
   * considera sempre que não dá cheque.  Implementar cheques correctamente
   * requer lógica mais extensa (avaliar linhas de ataque etc.).
   */
  const doesMoveGiveCheck = hasFn('doesMoveGiveCheck')
    ? global.doesMoveGiveCheck
    : function () {
        return false;
      };

  /**
   * Verifica se um lance pendura a peça que se moveu (ou seja, a peça não
   * ficará defendida após o movimento).  Se existir uma implementação
   * global, utiliza-a.  Caso contrário, usa um fallback que conta o número
   * de atacantes e defensores na casa de destino após a jogada.  A peça
   * ficará pendurada se o número de atacantes adversários for maior que o
   * número de defensores próprios.
   */
  const isMoveHanging = hasFn('isMoveHanging')
    ? global.isMoveHanging
    : (function () {
        // Fallback para gerar um mapa de ataques: número de peças de cor
        // específica que atacam cada casa do tabuleiro.  Usa
        // generateAllLegalMoves para obter todos os movimentos possíveis.
        const fallbackGenAttackMap = function (board, color) {
          const map = new Map();
          const mvs = generateAllLegalMoves(color, board);
          for (const m of mvs) {
            const key = `${m.to.row},${m.to.col}`;
            map.set(key, (map.get(key) || 0) + 1);
          }
          return map;
        };
        return function (move, board, color) {
          // Cria uma cópia e aplica o movimento
          const temp = deepCopyBoard(board);
          temp[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
          temp[move.from.row][move.from.col] = undefined;
          const opponent = color === 'black' ? 'white' : 'black';
          const oppMap = fallbackGenAttackMap(temp, opponent);
          const defMap = fallbackGenAttackMap(temp, color);
          const key = `${move.to.row},${move.to.col}`;
          const attackers = oppMap.get(key) || 0;
          const defenders = defMap.get(key) || 0;
          return attackers > defenders;
        };
      })();

  // ------------------------ Busca Minimax ---------------------------------
  /**
   * Função de quiescence search.  Expande a busca apenas em lances "ruidosos"
   * (capturas, promoções e cheques) para reduzir o efeito horizonte.  Usa
   * combinedEvaluate como avaliação estática.
   */
  function quiescence(board, alpha, beta, isMax) {
    let stand = combinedEvaluate(board);
    if (isMax) {
      if (stand >= beta) return beta;
      if (stand > alpha) alpha = stand;
    } else {
      if (stand <= alpha) return alpha;
      if (stand < beta) beta = stand;
    }
    const color = isMax ? 'black' : 'white';
    let moves = generateAllLegalMoves(color, board).filter((m) => {
      return isCaptureMove(m, board) || m.promotion || doesMoveGiveCheck(m, board, color);
    });
    moves = orderMoves(moves, board, 0);
    for (const mv of moves) {
      const temp = deepCopyBoard(board);
      temp[mv.to.row][mv.to.col] = mv.promotion ? mv.promotion : mv.piece;
      temp[mv.from.row][mv.from.col] = undefined;
      const sc = quiescence(temp, alpha, beta, !isMax);
      if (isMax) {
        if (sc > alpha) alpha = sc;
        if (alpha >= beta) return beta;
      } else {
        if (sc < beta) beta = sc;
        if (alpha >= beta) return alpha;
      }
    }
    return isMax ? alpha : beta;
  }

  /**
   * Função de minimax com poda alfa‑beta e contagem de "ply" para reduzir
   * mates mais rápidos.  Retorna um valor numérico que representa o quão
   * favorável a posição é para as pretas (valores mais negativos são
   * melhores para as pretas).  O parâmetro ply é usado para calcular
   * distância ao mate.
   */
  function minimax(board, depth, alpha, beta, isMax, ply) {
    ply = ply || 0;
    const color = isMax ? 'black' : 'white';
    const kingPos = findKing(color, board);
    if (kingPos && isKingUnderAttack(kingPos.row, kingPos.col, board[kingPos.row][kingPos.col], board)) {
      const MATE = 100000;
      return isMax ? -MATE + ply : MATE - ply;
    }
    if (depth === 0) {
      return quiescence(board, alpha, beta, isMax);
    }
    const moves = generateAllLegalMoves(color, board);
    if (!moves || moves.length === 0) {
      return combinedEvaluate(board);
    }
    const ordered = orderMoves(moves, board, ply);
    if (isMax) {
      let val = -Infinity;
      for (const m of ordered) {
        const temp = deepCopyBoard(board);
        temp[m.to.row][m.to.col] = m.promotion ? m.promotion : m.piece;
        temp[m.from.row][m.from.col] = undefined;
        const child = minimax(temp, depth - 1, alpha, beta, false, ply + 1);
        if (child > val) val = child;
        if (val > alpha) alpha = val;
        if (alpha >= beta) {
          // Actualiza killer move
          if (!killerMoves[ply]) killerMoves[ply] = [null, null];
          killerMoves[ply][1] = killerMoves[ply][0];
          killerMoves[ply][0] = m;
          break;
        }
      }
      return val;
    } else {
      let val = Infinity;
      for (const m of ordered) {
        const temp = deepCopyBoard(board);
        temp[m.to.row][m.to.col] = m.promotion ? m.promotion : m.piece;
        temp[m.from.row][m.from.col] = undefined;
        const child = minimax(temp, depth - 1, alpha, beta, true, ply + 1);
        if (child < val) val = child;
        if (val < beta) beta = val;
        if (alpha >= beta) {
          // Actualiza killer move
          if (!killerMoves[ply]) killerMoves[ply] = [null, null];
          killerMoves[ply][1] = killerMoves[ply][0];
          killerMoves[ply][0] = m;
          break;
        }
      }
      return val;
    }
  }

  // ------------------- Funções Auxiliares de IA ---------------------------
  /**
   * Seleciona um movimento aleatório da lista de movimentos.
   */
  function findRandomMove(moves) {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  /**
   * Seleciona o lance que captura a peça de maior valor líquido.  Se não
   * houver capturas, retorna um lance aleatório.
   */
  function findGreedyMove(moves, board) {
    let best = null;
    let bestVal = -Infinity;
    for (const mv of moves) {
      const target = board[mv.to.row][mv.to.col];
      if (target) {
        const gain = (pieceValues[target] || 0) - (pieceValues[mv.piece] || 0);
        if (gain > bestVal) {
          bestVal = gain;
          best = mv;
        }
      }
    }
    return best || findRandomMove(moves);
  }

  // -------------------------- Livro de Aberturas -------------------------
  // O livro de aberturas é um mapa que associa uma sequência de lances (em
  // notação simples como "e2e4,e7e5") a um lance de resposta para as pretas.
  const openingBook = new Map();
  // Linha principal da Ruy Lopez (variante Morphy). Cada chave é a
  // concatenação dos lances executados (branco e preto). Os lances são
  // representados como strings como "e2e4" (coluna, linha). As respostas das
  // pretas indicam a origem e destino da peça a mover.
  openingBook.set('e2e4', { from: { row: 1, col: 4 }, to: { row: 3, col: 4 } }); // e7e5
  openingBook.set('e2e4,e7e5,g1f3', { from: { row: 0, col: 1 }, to: { row: 2, col: 2 } }); // b8c6
  openingBook.set(
    'e2e4,e7e5,g1f3,b8c6,f1b5',
    { from: { row: 1, col: 0 }, to: { row: 2, col: 0 } }
  ); // a7a6
  openingBook.set(
    'e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4',
    { from: { row: 0, col: 6 }, to: { row: 2, col: 5 } }
  ); // g8f6
  openingBook.set(
    'e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4,g8f6,e1g1',
    { from: { row: 0, col: 5 }, to: { row: 1, col: 4 } }
  ); // f8e7
  openingBook.set(
    'e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4,g8f6,e1g1,f8e7,f1e1',
    { from: { row: 1, col: 1 }, to: { row: 3, col: 1 } }
  ); // b7b5
  openingBook.set(
    'e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4,g8f6,e1g1,f8e7,f1e1,b7b5,a4b3',
    { type: 'castle-short' }
  ); // O-O das pretas
  // Outras aberturas básicas: 1.d4 -> d5
  openingBook.set('d2d4', { from: { row: 1, col: 3 }, to: { row: 3, col: 3 } });

  /**
   * Constrói a chave do livro de aberturas a partir do histórico global de
   * lances.  moveHistory deve ser um array de strings como "e2e4".  Caso
   * não exista moveHistory no global, retorna uma string vazia.
   */
  function getOpeningKey() {
    if (!global.moveHistory || !Array.isArray(global.moveHistory)) return '';
    return global.moveHistory.join(',');
  }

  /**
   * Transforma um movimento do livro com tipo "castle-short" em uma estrutura
   * compatível com applyMove: rei move de e8 para g8.  Supõe que estamos a
   * jogar de pretas.
   */
  function convertCastleShort(board) {
    const kingRow = 0; // linha das pretas
    const from = { row: kingRow, col: 4 };
    const to = { row: kingRow, col: 6 };
    const piece = board && board[kingRow][4] ? board[kingRow][4] : 'k';
    return { from, to, piece };
  }

  // ------------------------ Função Principal ------------------------------
  /**
   * Executa o lance da IA com base no nível de dificuldade e no livro de
   * aberturas.  Se options especificar `board`, `color` ou `difficulty`, eles
   * são usados; caso contrário, utiliza as variáveis globais `currentBoard`,
   * `currentTurn` e `aiDifficulty`.  Após escolher o lance, se existir
   * `applyMove`, chama essa função; senão, modifica currentBoard diretamente.
   *
   * @param {object} options - Opções opcionais: { board, color, difficulty, depth }
   */
  IA.makeComputerMove = function (options) {
    options = options || {};
    const maxDepthOpt = options.depth || options.searchDepth || 3;
    const difficulty = options.difficulty || global.aiDifficulty || 3;
    const color = options.color || global.currentTurn || (global.window && global.window.currentTurn) || 'black';
    // Obtém o tabuleiro actual
    let rootBoard = null;
    if (options.board) {
      rootBoard = deepCopyBoard(options.board);
    } else if (global.currentBoard) {
      rootBoard = deepCopyBoard(global.currentBoard);
    } else if (global.window && global.window.currentBoard) {
      rootBoard = deepCopyBoard(global.window.currentBoard);
    } else if (global.board) {
      rootBoard = deepCopyBoard(global.board);
    }
    if (!rootBoard) {
      console.error('IA_combined: nenhum tabuleiro disponível para analisar.');
      return null;
    }
    // Jogamos apenas se for vez das pretas
    if (color !== 'black') {
      return null;
    }
    // Verifica se está na base do livro de aberturas
    const historyKey = getOpeningKey();
    if (openingBook.has(historyKey)) {
      const bookEntry = openingBook.get(historyKey);
      let move;
      if (bookEntry.type === 'castle-short') {
        move = convertCastleShort(rootBoard);
      } else {
        move = {
          from: { row: bookEntry.from.row, col: bookEntry.from.col },
          to: { row: bookEntry.to.row, col: bookEntry.to.col },
          piece: rootBoard[bookEntry.from.row][bookEntry.from.col],
        };
      }
      // Aplica o lance de abertura
      if (move && typeof global.applyMove === 'function') {
        // Se a aplicação expôs uma função applyMove, utilize-a para garantir que
        // a interface e todos os estados (roque, en passant, contadores) sejam
        // actualizados correctamente.
        global.applyMove(move);
      } else if (move) {
        // Caso não exista applyMove, aplica a jogada manualmente e tenta
        // actualizar o tabuleiro e o turno para que a jogada seja reflectida na UI.
        try {
          // Actualiza o tabuleiro clonado
          rootBoard[move.to.row][move.to.col] = move.piece;
          rootBoard[move.from.row][move.from.col] = undefined;
          // Substitui o tabuleiro global, se existir
          if (global.currentBoard) {
            global.currentBoard = rootBoard;
          }
          if (global.board) {
            global.board = rootBoard;
          }
          // Alterna o turno para as brancas (já que pretas acabaram de jogar)
          if (global.currentTurn) {
            global.currentTurn = 'white';
          }
          // Se existirem as funções de renderização e troca de turno, invoca-as
          if (typeof global.renderBoard === 'function') {
            global.renderBoard();
          }
          if (typeof global.switchTurn === 'function') {
            // Como o turno já foi ajustado, switchTurn apenas actualizará
            // mensagens e não chamará a IA novamente para evitar recursão.
            global.switchTurn();
          }
        } catch (e) {
          console.error('IA_combined: falha ao aplicar movimento de abertura', e);
        }
      }
      console.log('IA_combined: jogada de abertura escolhida', move);
      return move;
    }
    // Gera todos os lances legais
    const allMoves = generateAllLegalMoves('black', rootBoard);
    if (!allMoves || allMoves.length === 0) {
      console.log('IA_combined: sem lances disponíveis.');
      return null;
    }
    let chosenMove = null;
    // Seleciona o movimento de acordo com a dificuldade
    if (difficulty === 1) {
      chosenMove = findRandomMove(allMoves);
    } else if (difficulty === 2) {
      chosenMove = findGreedyMove(allMoves, rootBoard);
    } else {
      const depth = Math.min(maxDepthOpt, difficulty + 1); // Ex.: nível 3 -> profundidade 4
      let bestMove = null;
      let bestScore = -Infinity;
      const orderedRoot = orderMoves(allMoves, rootBoard, 0);
      for (const mv of orderedRoot) {
        const temp = deepCopyBoard(rootBoard);
        temp[mv.to.row][mv.to.col] = mv.promotion ? mv.promotion : mv.piece;
        temp[mv.from.row][mv.from.col] = undefined;
        const score = minimax(temp, depth - 1, -Infinity, Infinity, false, 1);
        if (score > bestScore) {
          bestScore = score;
          bestMove = mv;
        }
      }
      chosenMove = bestMove;
    }
    // Fallback de segurança: evita lances que penduram peça
    try {
      if (chosenMove && isMoveHanging(chosenMove, rootBoard, 'black')) {
        const ordered = orderMoves(allMoves, rootBoard, 0);
        for (const mv of ordered) {
          if (!isMoveHanging(mv, rootBoard, 'black')) {
            console.log(
              'IA_combined: lance penduraria peça; escolhendo alternativa mais segura',
              mv,
              'em vez de',
              chosenMove
            );
            chosenMove = mv;
            break;
          }
        }
      }
    } catch (e) {}
    // Aplica o lance seleccionado
    if (chosenMove && typeof global.applyMove === 'function') {
      // Usa a função de aplicação de movimento fornecida pela aplicação.
      global.applyMove(chosenMove);
    } else if (chosenMove) {
      // Aplica o movimento manualmente e tenta actualizar a interface.
      try {
        rootBoard[chosenMove.to.row][chosenMove.to.col] = chosenMove.promotion
          ? chosenMove.promotion
          : chosenMove.piece;
        rootBoard[chosenMove.from.row][chosenMove.from.col] = undefined;
        if (global.currentBoard) {
          global.currentBoard = rootBoard;
        }
        if (global.board) {
          global.board = rootBoard;
        }
        // Alterna o turno para as brancas
        if (global.currentTurn) {
          global.currentTurn = 'white';
        }
        // Re-renderiza o tabuleiro e actualiza o turno caso as funções existam
        if (typeof global.renderBoard === 'function') {
          global.renderBoard();
        }
        if (typeof global.switchTurn === 'function') {
          global.switchTurn();
        }
      } catch (e) {
        console.error('IA_combined: falha ao aplicar movimento', e);
      }
    }
    console.log('IA_combined: movimento escolhido', chosenMove);
    return chosenMove;
  };

  function pstValue(piece, row, col) {
  const isBlack = piece === piece.toLowerCase();
  const r = isBlack ? row : 7 - row;
  switch (piece.toLowerCase()) {
    case 'p': return pawnPST[r][col];
    case 'n': return knightPST[r][col];
    case 'b': return bishopPST[r][col];
    case 'r': return rookPST[r][col];
    case 'q': return queenPST[r][col];
    case 'k': return kingPST[r][col];
    default: return 0;
  }
}

function evaluateMaterialAndPST(board) {
  let sum = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = pieceValues[p] || 0;
      const pst = pstValue(p, r, c);
      sum += (p === p.toUpperCase()) ? (val + pst) : -(val + pst);
    }
  }
  return sum;
}

function centralControl(board) {
  // Casas centrais: d4/e4/d5/e5 (em coordenadas [r][c] = [4,3],[4,4],[3,3],[3,4])
  const centers = [{r:4,c:3},{r:4,c:4},{r:3,c:3},{r:3,c:4}];
  let score = 0;
  for (const {r,c} of centers) {
    const p = board[r][c];
    if (!p) continue;
    // pequeno incentivo a peões/menores (brancas positivas, pretas negativas)
    const bonus =
      (p.toLowerCase() === 'p') ? 10 :
      (p.toLowerCase() === 'n' || p.toLowerCase() === 'b') ? 6 : 0;
    score += (p === p.toUpperCase()) ? bonus : -bonus;
  }
  return score;
}

function castleBonus(board) {
  // Bônus simples se os reis já estão em g1/g8 e alguma torre em f/h ajustada
  let score = 0;
  // preto (g8 == [0][6])
  if (board[0][6] === 'k') score -= 25; // bom para pretas -> score diminui
  // branco (g1 == [7][6])
  if (board[7][6] === 'K') score += 25;
  return score;
}

function combinedEvaluate(board) {
  return evaluateMaterialAndPST(board) + centralControl(board) + castleBonus(board);
}


  // Exporta a IA no escopo global
  global.IA_combined = IA;
  // Mantém compatibilidade: se makeComputerMove não estiver definido, associa-o.
  if (typeof global.makeComputerMove === 'undefined') {
    global.makeComputerMove = function (options) {
      return IA.makeComputerMove(options);
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);