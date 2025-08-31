/*
 IA_upgrade_v3_compat.js

 Esta implementação foi ajustada para ser compatível com o projeto de xadrez existente.
 Ela incorpora as melhorias do IA_upgrade_v3 (quiescence com cheques, ordenação
 melhorada, penalidade para peças desprotegidas, heurísticas simples de finais e
 preferências por mates mais rápidos) e adiciona camadas de compatibilidade:

 1) Fallback de `generateAllLegalMoves`: se o projeto não expõe uma função
    global com esse nome, utiliza-se `isLegalMove` para iterar por todas as
    casas do tabuleiro e gerar os lances legais. Isso permite que a IA funcione
    mesmo que a geração de lances não esteja disponível globalmente.

 2) Fallback de tabuleiro e turno: tenta obter o tabuleiro a partir de
    `options.board`, depois de `window.currentBoard` e, por fim,
    `window.board`. O turno é inferido de `options.color` ou
    `window.currentTurn`.

 3) Atalho global `makeComputerMove`: expõe `makeComputerMove` no escopo
    global (window) para manter compatibilidade com chamadas existentes
    em main.js. Assim, não é necessário modificar o restante do código para
    chamar a nova IA.

 4) Não requer que as variáveis globais `ply` e `moveHistory` estejam
    definidas, pois estas são manipuladas no main.js.

 Ao integrar este arquivo, adicione uma tag <script> para carregá-lo no
 final da lista de scripts (após main.js) no index.html. Certifique-se de
 expor o tabuleiro e o turno com `window.currentBoard = board;` e
 `window.currentTurn = currentTurn;` no seu script principal.
*/

(function (global) {
  const IA = {};

  // ---------------- Utilidades e Fallbacks -----------------
  const hasFn = (name) => typeof global[name] === 'function';

  // deepCopyBoard: cria uma cópia do tabuleiro 8x8. Copia valores e mantém
  // undefined para casas vazias.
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

  // Valores das peças (maiúsculas = brancas, minúsculas = pretas). Caso
  // pieceValues exista globalmente, usa-se essa definição.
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

  // killerMoves: tabela de lances matadores utilizada para ordenação e
  // eficiência de poda alfa-beta. Se já houver uma definição global,
  // respeita-a; caso contrário, inicializa-a.
  const killerMoves =
    typeof global.killerMoves !== 'undefined'
      ? global.killerMoves
      : Array(64)
          .fill(null)
          .map(() => [null, null]);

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

  // Fallback de funções essenciais
  const isKingUnderAttack = hasFn('isKingUnderAttack')
    ? global.isKingUnderAttack
    : function () {
        return false;
      };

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

  const isCaptureMove = hasFn('isCaptureMove')
    ? global.isCaptureMove
    : function (move, board) {
        return !!(board && board[move.to.row][move.to.col]);
      };

  // Fallback robusto para generateAllLegalMoves.
  // Caso o projeto exponha sua própria implementação, ela será utilizada.
  let useFallbackGen = false;
  const generateAllLegalMoves = hasFn('generateAllLegalMoves')
    ? global.generateAllLegalMoves
    : (function () {
        // Se existir isLegalMove no projeto, utilizamos como base.
        if (hasFn('isLegalMove')) {
          useFallbackGen = true;
          return function (color, board) {
            const moves = [];
            if (!board) return moves;

            // Helpers para identificar peças pretas/brancas (com base em maiúsculas e minúsculas)
            const isBlack = (p) => p && p === p.toLowerCase();
            const isWhite = (p) => p && p === p.toUpperCase();

            for (let fromRow = 0; fromRow < 8; fromRow++) {
              for (let fromCol = 0; fromCol < 8; fromCol++) {
                const piece = board[fromRow][fromCol];
                if (!piece) continue;
                // Filtra peças pela cor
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
                        // Se for um peão chegando ao final do tabuleiro, promovemos a dama
                        if (
                          lower === 'p' &&
                          ((color === 'white' && toRow === 0) ||
                            (color === 'black' && toRow === 7))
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
                      // ignora exceções de isLegalMove
                    }
                  }
                }
              }
            }
            return moves;
          };
        } else {
          // sem isLegalMove ou generateAllLegalMoves, não há lances possíveis
          console.warn(
            'IA v3: generateAllLegalMoves/isLegalMove não encontradas — exponha uma delas no global. Sem isso a IA não pode buscar lances.'
          );
          return function () {
            return [];
          };
        }
      })();

  // Caso esteja usando o fallback, exponha a função para que o projeto possa reutilizá-la se necessário
  if (useFallbackGen && !hasFn('generateAllLegalMoves')) {
    global.generateAllLegalMoves = generateAllLegalMoves;
  }

  // generateAttackMap: se o projeto já define, usa; caso contrário, cria a partir de generateAllLegalMoves.
  const generateAttackMap = hasFn('generateAttackMap')
    ? global.generateAttackMap
    : function (board, color) {
        const map = new Map();
        const mvs = generateAllLegalMoves(color, board);
        for (const m of mvs) {
          const key = `${m.to.row},${m.to.col}`;
          map.set(key, (map.get(key) || 0) + 1);
        }
        return map;
      };

  // Verifica se um movimento resulta em cheque ao oponente
  function doesMoveGiveCheck(move, board, color) {
    const temp = deepCopyBoard(board);
    temp[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
    temp[move.from.row][move.from.col] = undefined;
    const opponent = color === 'black' ? 'white' : 'black';
    const kPos = findKing(opponent, temp);
    if (!kPos) return false;
    return isKingUnderAttack(kPos.row, kPos.col, temp[kPos.row][kPos.col], temp);
  }

  // Verifica se ao mover a peça para o destino ela ficará pendurada (mais atacantes do que defensores)
  function isMoveHanging(move, board, color) {
    const temp = deepCopyBoard(board);
    temp[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
    temp[move.from.row][move.from.col] = undefined;
    const opponent = color === 'black' ? 'white' : 'black';
    const oppMap = generateAttackMap(temp, opponent);
    const defMap = generateAttackMap(temp, color);
    const key = `${move.to.row},${move.to.col}`;
    const attackers = oppMap.get(key) || 0;
    const defenders = defMap.get(key) || 0;
    return attackers > defenders;
  }

  // Ordenação de lances: prioriza capturas valiosas, killers, cheques e evita pendurar peças
  function orderMoves(moves, board, depth) {
    depth = depth || 0;
    const scored = moves.map((mv) => {
      let score = 0;
      const targetPiece = board[mv.to.row][mv.to.col];
      if (targetPiece !== undefined && targetPiece !== null) {
        const valT = pieceValues[targetPiece] || 0;
        const valA = pieceValues[mv.piece] || 0;
        score = 1000 + (valT - valA);
      } else {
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
      const color = mv.piece === mv.piece.toLowerCase() ? 'black' : 'white';
      try {
        if (doesMoveGiveCheck(mv, board, color)) score += 800;
      } catch (e) {}
      try {
        if (mv.piece.toLowerCase() === 'q' && isMoveHanging(mv, board, color)) {
          score -= 2000;
        } else if (isMoveHanging(mv, board, color)) {
          score -= 600;
        }
      } catch (e) {}
      return { move: mv, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored.map((x) => x.move);
  }

  // Avaliação de material simples
  function baseEvaluate(board) {
    if (hasFn('evaluateBoard')) return global.evaluateBoard(board);
    let total = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const val = pieceValues[p] || 0;
        if (p === p.toLowerCase()) total += val;
        else total -= val;
      }
    }
    return total;
  }

  // Heurística simples de finais (ajuda a conduzir mate com torre/rainha + rei)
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
    const blackHasMajor = blackPieces.some((x) => x.p.toLowerCase() === 'r' || x.p.toLowerCase() === 'q');
    const onlyWhiteKing = whitePieces.every((x) => x.p.toLowerCase() === 'k');
    if (blackHasMajor && onlyWhiteKing) {
      const bk = findKing('black', board);
      const wk = findKing('white', board);
      if (bk && wk) {
        const dist = Math.abs(bk.row - wk.row) + Math.abs(bk.col - wk.col);
        score += Math.max(0, 100 - dist * 10);
        for (const bp of blackPieces) {
          if (bp.p.toLowerCase() === 'r' || bp.p.toLowerCase() === 'q') {
            if (bp.r === wk.row || bp.c === wk.col) {
              score += bp.p.toLowerCase() === 'r' ? 150 : 220;
            }
          }
        }
      }
    }
    return score;
  }

  // Penalidade para peças penduradas
  function hangingPenalty(board) {
    const wMap = generateAttackMap(board, 'white');
    const bMap = generateAttackMap(board, 'black');
    let penalty = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (!piece) continue;
        const isWhite = piece === piece.toUpperCase();
        const key = `${r},${c}`;
        const attackers = isWhite ? bMap.get(key) || 0 : wMap.get(key) || 0;
        const defenders = isWhite ? wMap.get(key) || 0 : bMap.get(key) || 0;
        if (attackers > defenders) {
          const pVal = Math.abs(pieceValues[piece] || 0);
          const pen = Math.max(40, Math.floor(pVal * (attackers - defenders) * 0.45));
          const extra = piece.toLowerCase() === 'q' ? 200 : 0;
          penalty += isWhite ? pen + extra : -(pen + extra);
        }
      }
    }
    return penalty;
  }

  // Função de avaliação combinada
  function combinedEvaluate(board) {
    return baseEvaluate(board) + endgameHeuristic(board) + hangingPenalty(board);
  }

  // Função de quiescence search: explora capturas, promoções e cheques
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
    let noisy = generateAllLegalMoves(color, board).filter((m) => {
      return isCaptureMove(m, board) || m.promotion || doesMoveGiveCheck(m, board, color);
    });
    noisy = orderMoves(noisy, board, 0);
    for (const mv of noisy) {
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

  // Minimax com alfa-beta e mate-distance
  function minimax(board, depth, alpha, beta, isMax, ply) {
    ply = ply || 0;
    const color = isMax ? 'black' : 'white';
    const k = findKing(color, board);
    if (k && isKingUnderAttack(k.row, k.col, board[k.row][k.col], board)) {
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
          // Atualiza killer moves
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
          if (!killerMoves[ply]) killerMoves[ply] = [null, null];
          killerMoves[ply][1] = killerMoves[ply][0];
          killerMoves[ply][0] = m;
          break;
        }
      }
      return val;
    }
  }

  // ---------- Interface pública: makeComputerMove ----------
  IA.makeComputerMove = function (options) {
    options = options || {};
    const maxDepth = options.depth || options.searchDepth || 3;
    const color = options.color || global.currentTurn || global.window?.currentTurn || 'black';
    // Determina o tabuleiro: tenta usar explicitamente (options.board), depois currentBoard, depois board exportado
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
      console.error('IA: nenhum tabuleiro encontrado (currentBoard/board)');
      return null;
    }
    const isMax = color === 'black';
    const moves = generateAllLegalMoves(color, rootBoard);
    if (!moves || moves.length === 0) return null;
    let bestMove = null;
    let bestScore = -Infinity;
    let orderedRoot = orderMoves(moves, rootBoard, 0);
    for (let depth = 1; depth <= maxDepth; depth++) {
      let localBest = null;
      let localBestScore = -Infinity;
      for (const mv of orderedRoot) {
        const temp = deepCopyBoard(rootBoard);
        temp[mv.to.row][mv.to.col] = mv.promotion ? mv.promotion : mv.piece;
        temp[mv.from.row][mv.from.col] = undefined;
        const sc = isMax
          ? minimax(temp, depth - 1, -Infinity, Infinity, false, 1)
          : minimax(temp, depth - 1, -Infinity, Infinity, true, 1);
        if (sc > localBestScore) {
          localBestScore = sc;
          localBest = mv;
        }
      }
      if (localBest) {
        bestMove = localBest;
        bestScore = localBestScore;
      }
      // reordena as jogadas com profundidade atual
      orderedRoot = orderMoves(moves, rootBoard, depth);
    }
    let chosenMove = bestMove;
    // fallback simples: evita lances que penduram uma peça imediatamente
    try {
      if (chosenMove) {
        if (isMoveHanging(chosenMove, rootBoard, color)) {
          const allM = orderMoves(moves, rootBoard, 0);
          for (const alt of allM) {
            if (!isMoveHanging(alt, rootBoard, color)) {
              console.log(
                'IA_upgrade_v3_compat: lance penduraria peça; escolhendo alternativa mais segura',
                alt,
                'em vez de',
                chosenMove
              );
              chosenMove = alt;
              break;
            }
          }
        }
      }
    } catch (e) {}
    // Aplicar o lance no tabuleiro global se possível (usa applyMove se existir)
    if (chosenMove && hasFn('applyMove')) {
      global.applyMove(chosenMove);
    } else if (chosenMove && global.currentBoard) {
      try {
        global.currentBoard[chosenMove.to.row][chosenMove.to.col] = chosenMove.promotion
          ? chosenMove.promotion
          : chosenMove.piece;
        global.currentBoard[chosenMove.from.row][chosenMove.from.col] = undefined;
      } catch (e) {
        console.error('IA_upgrade_v3_compat: falha ao aplicar chosenMove no currentBoard', e);
      }
    }
    console.log('IA_upgrade_v3_compat: move escolhido', chosenMove, 'score', bestScore);
    return chosenMove;
  };

  // Exporta a IA no escopo global
  global.IA_upgrade_v3 = IA;
  // Atalho para compatibilidade com versões antigas
  if (typeof global.makeComputerMove === 'undefined') {
    global.makeComputerMove = function (options) {
      return IA.makeComputerMove(options);
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);