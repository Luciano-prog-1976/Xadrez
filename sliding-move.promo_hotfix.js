
/**
 * sliding-move.js
 * Anima movimentos das peças (deslizante) e habilita sprites (imagens) no tabuleiro.
 * Compatível com o DOM existente (tabela .chessboard, células <td>).
 *
 * Como usar:
 *  1) Inclua este arquivo após main.js no index.html.
 *  2) (Opcional) Inclua também pieces.css e a pasta /pieces com as 12 SVGs para ver imagens bonitas.
 *  3) Substitua a atualização direta do tabuleiro em makeMove() por:
 *        await window.animateAndApplyMove({ from:{row:fromRow,col:fromCol}, to:{row:row,col:col}, piece });
 *     e remova a chamada imediata a renderBoard(); (este módulo já chama nos momentos certos).
 *  4) Para usar sprites automaticamente, este arquivo troca window.renderBoard por uma versão que desenha imagens.
 *
 * Obs: IA_combined.js já procura por window.applyMove. Nós expomos window.applyMove
 *      chamando a animação antes de aplicar o lance, então a IA também animará.
 */

// Helpers para sincronizar variáveis globais usadas no projeto
function readEP() { // enPassantTarget
  try { return (typeof enPassantTarget !== 'undefined') ? enPassantTarget : window.enPassantTarget; }
  catch { return window.enPassantTarget; }
}
function writeEP(v) {
  try { if (typeof enPassantTarget !== 'undefined') enPassantTarget = v; } catch {}
  window.enPassantTarget = v;
}

function readPromoPending() {
  try { return (typeof promotionPending !== 'undefined') ? promotionPending : window.promotionPending; }
  catch { return window.promotionPending; }
}
function writePromoPending(v) {
  try { if (typeof promotionPending !== 'undefined') promotionPending = v; } catch {}
  window.promotionPending = v;
}

function readPromoSquare() {
  try { return (typeof promotionSquare !== 'undefined') ? promotionSquare : window.promotionSquare; }
  catch { return window.promotionSquare; }
}
function writePromoSquare(v) {
  try { if (typeof promotionSquare !== 'undefined') promotionSquare = v; } catch {}
  window.promotionSquare = v;
}

function cloneBoardState(boardState) {
  if (!Array.isArray(boardState)) return [];
  return boardState.map(row => Array.isArray(row) ? row.slice() : new Array(8));
}

function getUndoStack() {
  if (!Array.isArray(window.__undoStack)) window.__undoStack = [];
  return window.__undoStack;
}

function getRedoStack() {
  if (!Array.isArray(window.__redoStack)) window.__redoStack = [];
  return window.__redoStack;
}

function snapshotState(moveMeta) {
  const ep = readEP();
  const promoSq = readPromoSquare();
  return {
    board: cloneBoardState(window.board),
    currentTurn: (typeof currentTurn !== 'undefined') ? currentTurn : window.currentTurn,
    enPassantTarget: ep ? { ...ep } : null,
    promotionPending: readPromoPending(),
    promotionSquare: promoSq ? { ...promoSq } : null,
    moveHistory: Array.isArray(window.moveHistory) ? window.moveHistory.slice() : [],
    whiteKingMoved: !!window.whiteKingMoved,
    blackKingMoved: !!window.blackKingMoved,
    whiteRookMovedLeft: !!window.whiteRookMovedLeft,
    whiteRookMovedRight: !!window.whiteRookMovedRight,
    blackRookMovedLeft: !!window.blackRookMovedLeft,
    blackRookMovedRight: !!window.blackRookMovedRight,
    whiteHasCastled: !!window.whiteHasCastled,
    blackHasCastled: !!window.blackHasCastled,
    ply: typeof window.ply === 'number' ? window.ply : (typeof ply !== 'undefined' ? ply : 0),
    gameOver: typeof window.gameOver === 'boolean' ? window.gameOver : (typeof gameOver !== 'undefined' ? gameOver : false),
    performedMove: moveMeta ? {
      from: { row: moveMeta.from.row, col: moveMeta.from.col },
      to: { row: moveMeta.to.row, col: moveMeta.to.col },
      piece: moveMeta.piece,
      promotion: moveMeta.promotion || null,
      captured: moveMeta.captured !== undefined ? moveMeta.captured : null,
      actor: moveMeta.actor || 'human'
    } : null
  };
}

function pushUndoSnapshot(moveMeta) {
  try {
    if (!Array.isArray(window.board)) return;
    const snapshot = snapshotState(moveMeta);
    const undoStack = getUndoStack();
    undoStack.push(snapshot);
    const redoStack = getRedoStack();
    if (!window.__redoPlaying) {
      redoStack.length = 0;
    }
  } catch (err) {
    console.error('Falha ao armazenar estado para undo:', err);
  }
}

// Init seguro das flags (caso não existam)
['whiteKingMoved','blackKingMoved',
 'whiteRookMovedLeft','whiteRookMovedRight',
 'blackRookMovedLeft','blackRookMovedRight'
].forEach(k => { if (typeof window[k] === 'undefined') window[k] = false; });

// Helper para marcar flags de roque
function markCastleFlags(piece, fromRow, fromCol, toRow, toCol, capturedPiece) {
  // Rei moveu
  if (piece === 'K') window.whiteKingMoved = true;
  if (piece === 'k') window.blackKingMoved = true;

  // Torre moveu a partir das casas originais
  if (piece === 'R') {
    if (fromRow === 7 && fromCol === 0) window.whiteRookMovedLeft  = true; // a1
    if (fromRow === 7 && fromCol === 7) window.whiteRookMovedRight = true; // h1
  }
  if (piece === 'r') {
    if (fromRow === 0 && fromCol === 0) window.blackRookMovedLeft  = true; // a8
    if (fromRow === 0 && fromCol === 7) window.blackRookMovedRight = true; // h8
  }

  // Se foi roque (rei andou 2 colunas), marca o lado usado
  if ((piece === 'K' || piece === 'k') && Math.abs(toCol - fromCol) === 2) {
    if (piece === 'K') {
      if (toCol > fromCol) window.whiteRookMovedRight = true; // g1 (curto)
      else                 window.whiteRookMovedLeft  = true; // c1 (longo)
    } else {
      if (toCol > fromCol) window.blackRookMovedRight = true; // g8
      else                 window.blackRookMovedLeft  = true; // c8
    }
  }

  // Torre capturada na casa original invalida o roque daquele lado
  if (capturedPiece === 'R') {
    if (toRow === 7 && toCol === 0) window.whiteRookMovedLeft  = true; // a1 capturada
    if (toRow === 7 && toCol === 7) window.whiteRookMovedRight = true; // h1 capturada
  }
  if (capturedPiece === 'r') {
    if (toRow === 0 && toCol === 0) window.blackRookMovedLeft  = true; // a8 capturada
    if (toRow === 0 && toCol === 7) window.blackRookMovedRight = true; // h8 capturada
  }
}


(function () {
  const hasWAAPI = typeof Element !== "undefined" && Element.prototype && Element.prototype.animate;

  // --- util DOM ---
  function getCell(row, col) {
    const table = document.querySelector(".chessboard");
    if (!table) return null;
    return table.querySelector(`td[data-row="${row}"][data-col="${col}"]`);
  }
  function rectOfCell(row, col) {
    const cell = getCell(row, col);
    if (!cell) return null;
    const r = cell.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }
  function createFloatFromCell(row, col) {
    const cell = getCell(row, col);
    if (!cell) return null;
    // pega conteúdo atual (unicode ou sprite)
    const float = document.createElement("div");
    float.className = "piece-float";
    // tenta clonar um sprite, se existir
    const sprite = cell.querySelector(".sprite");
    if (sprite) {
      const clone = sprite.cloneNode(true);
      clone.style.width = "100%";
      clone.style.height = "100%";
      clone.style.transform = "none";
      float.appendChild(clone);
    } else {
      // fallback: usa o texto unicode
      const span = document.createElement("span");
      span.textContent = cell.textContent;
      const cs = window.getComputedStyle(cell);
      span.style.fontSize = cs.fontSize || "36px";
      span.style.lineHeight = "1";
      span.style.display = "flex";
      span.style.alignItems = "center";
      span.style.justifyContent = "center";
      float.appendChild(span);
    }
    const r = cell.getBoundingClientRect();
    float.style.position = "fixed";
    float.style.left = r.left + "px";
    float.style.top = r.top + "px";
    float.style.width = r.width + "px";
    float.style.height = r.height + "px";
    float.style.pointerEvents = "none";
    float.style.willChange = "transform";
    float.style.zIndex = 9999;
    return float;
  }

  function createFloatFromPiece(piece, row, col) {
    const cell = getCell(row, col);
    if (!cell || !piece) return null;
    const float = document.createElement("div");
    float.className = "piece-float";
    const spriteClass = PIECE_CLASS[piece];
    if (spriteClass) {
      const div = document.createElement("div");
      div.className = "sprite sprite-" + spriteClass;
      float.appendChild(div);
    } else {
      const span = document.createElement("span");
      span.textContent = (window.getPieceUnicode ? window.getPieceUnicode(piece) : "") || piece;
      span.style.display = "flex";
      span.style.alignItems = "center";
      span.style.justifyContent = "center";
      span.style.fontSize = window.getComputedStyle(cell).fontSize || "36px";
      span.style.lineHeight = "1";
      float.appendChild(span);
    }
    const r = cell.getBoundingClientRect();
    float.style.position = "fixed";
    float.style.left = r.left + "px";
    float.style.top = r.top + "px";
    float.style.width = r.width + "px";
    float.style.height = r.height + "px";
    float.style.pointerEvents = "none";
    float.style.willChange = "transform";
    float.style.zIndex = 9999;
    return float;
  }

  function hideCellContent(row, col) {
  const c = getCell(row, col);
  if (!c) return;
  // Não mexa na célula (TD)! Oculte apenas o conteúdo/sprite.
  const el = c.querySelector('.sprite') || c.firstElementChild;
  if (el) {
    el.style.visibility = 'hidden'; // ou el.style.opacity = '0';
  } else {
    c.dataset.prevColor = c.style.color || '';
    c.style.color = 'transparent';
  }
}
  function showCellContent(row, col) {
  const c = getCell(row, col);
  if (!c) return;
  const el = c.querySelector('.sprite') || c.firstElementChild;
  if (el) {
    el.style.visibility = ''; // ou el.style.opacity = '';
  } else if ('prevColor' in c.dataset) {
    c.style.color = c.dataset.prevColor;
    delete c.dataset.prevColor;
  }
}

  // Mapeia letras para classes de sprite
  const PIECE_CLASS = {
    "K": "wk", "Q": "wq", "R": "wr", "B": "wb", "N": "wn", "P": "wp",
    "k": "bk", "q": "bq", "r": "br", "b": "bb", "n": "bn", "p": "bp"
  };

  // Renderizador com sprites: substitui o renderBoard original
  function installSpriteRenderer() {
    if (typeof window.renderBoard !== "function") return;
    const originalRender = window.renderBoard;

    function renderWithSprites() {
      originalRender();
      const table = document.querySelector(".chessboard");
      if (!table || !window.board) return;

      const cells = table.querySelectorAll("td[data-row][data-col]");
      cells.forEach((cell) => {
          const row = Number(cell.dataset.row);
          const col = Number(cell.dataset.col);
          const piece = window.board?.[row]?.[col];
          cell.innerHTML = ""; // esvazia o texto
          if (piece !== undefined) {
            const div = document.createElement("div");
            const cl = PIECE_CLASS[piece];
            if (cl) {
              div.className = "sprite sprite-" + cl;
            } else {
              // fallback para unicode se não mapear
              div.textContent = (window.getPieceUnicode ? window.getPieceUnicode(piece) : "") || "";
              div.style.display = "flex";
              div.style.alignItems = "center";
              div.style.justifyContent = "center";
              div.style.fontSize = "36px";
              div.style.lineHeight = "1";
            }
            cell.appendChild(div);
          }
      });
    }

    // já instala imediatamente
    window.renderBoard = renderWithSprites;
    // primeira rodada (se já houver tabuleiro)
    try { renderWithSprites(); } catch (e) {}
  }

  // Insere um Style básico para sprites e animação (em caso do usuário esquecer pieces.css)
  (function injectBaseStyles() {
    const css = `
      .sprite { width: 100%; height: 100%; background-repeat: no-repeat; background-position: center; background-size: contain; }
      .piece-float { filter: drop-shadow(0 2px 4px rgba(0,0,0,.25)); }
      /* Tamanhos defensivos para inspeção */
      .chessboard td { position: relative; }
    `;
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
  })();

  /**
   * Anima e aplica um lance ao estado global (board/currentTurn).
   * move: {from:{row,col}, to:{row,col}, piece?:'P'|'k'...}
   * opts: { duration?: number, easing?: string, skipAnimation?: boolean }
   */
  async function animateAndApplyMove(move, opts) {
  opts = opts || {};
  const actor = (opts && typeof opts.actor === 'string') ? opts.actor : 'human';
  const duration = Number.isFinite(opts.duration) ? opts.duration : 220;
  const easing = opts.easing || "ease-out";
  const skip = !!opts.skipAnimation;
  const skipRecord = !!opts.skipRecord;
  const skipHistory = !!opts.skipHistory;
  const skipTurnSwitch = !!opts.skipTurnSwitch;

  if (!window.board) throw new Error("board inexistente");
  const fromRow = move.from.row, fromCol = move.from.col;
  const toRow   = move.to.row,   toCol   = move.to.col;
  const piece   = move.piece ?? window.board?.[fromRow]?.[fromCol];
  const sameSquare = (fromRow === toRow && fromCol === toCol);

  if (!sameSquare) {
    const metaMove = {
      from: { row: fromRow, col: fromCol },
      to: { row: toRow, col: toCol },
      piece,
      promotion: move.promotion || null,
      captured: window.board?.[toRow]?.[toCol],
      actor
    };
    if (!skipRecord) {
      pushUndoSnapshot(metaMove);
    }
  }

  // ---- animação (opcional) ----
  let cleanup = () => {};
  if (!skip) {
    const fromRect = rectOfCell(fromRow, fromCol);
    const toRect   = rectOfCell(toRow, toCol);
    if (fromRect && toRect) {
      const float = createFloatFromCell(fromRow, fromCol) || createFloatFromPiece(piece, fromRow, fromCol);
      if (float) {
        document.body.appendChild(float);
        hideCellContent(fromRow, fromCol);
        const captured = !sameSquare && window.board[toRow][toCol] !== undefined;

        const dx = (toRect.x - fromRect.x);
        const dy = (toRect.y - fromRect.y);

        if (hasWAAPI) {
          await float.animate(
            [{ transform: "translate(0,0)" }, { transform: `translate(${dx}px, ${dy}px)` }],
            { duration, easing, fill: "forwards" }
          ).finished;
        } else {
          float.style.transition = `transform ${duration}ms ${easing}`;
          await new Promise(res => {
            requestAnimationFrame(() => {
              float.style.transform = `translate(${dx}px, ${dy}px)`;
              setTimeout(res, duration + 16);
            });
          });
        }
        cleanup = () => {
          float.remove();
          showCellContent(fromRow, fromCol);
          if (!captured) showCellContent(toRow, toCol);
        };
      }
    }
  }

  // ---- aplica o lance no estado ----
  if (sameSquare) {
    // Ex.: finalização de promoção: apenas garante a peça na casa destino.
    window.board[toRow][toCol] = piece ?? window.board[toRow][toCol];
  } else {
    const originalDestinationPiece = window.board[toRow][toCol];
    window.board[toRow][toCol] = piece;
    window.board[fromRow][fromCol] = undefined;
    const capturedPiece = originalDestinationPiece;

    // >>> ATUALIZA AS FLAGS DE ROQUE <<<
    markCastleFlags(piece, fromRow, fromCol, toRow, toCol, capturedPiece);


    // Torre capturada (flags de roque)
    if (capturedPiece === 'R') {
      if (toRow === 7 && toCol === 0) window.whiteRookMovedLeft = true;
      if (toRow === 7 && toCol === 7) window.whiteRookMovedRight = true;
    }

    // En Passant (remoção do peão capturado)
    const EP = readEP();
    if (String(piece).toUpperCase() === 'P' && EP &&
        toRow === EP.row && toCol === EP.col) {
      const captureRow = (piece === 'P') ? toRow + 1 : toRow - 1;
      window.board[captureRow][toCol] = undefined;
    }

    // Flags de rei/torre que se moveram
    if (String(piece).toUpperCase() === 'K') {
      if (piece === 'K') window.whiteKingMoved = true; else window.blackKingMoved = true;
    }
    if (String(piece).toUpperCase() === 'R') {
      if (fromRow === 7 && fromCol === 0) window.whiteRookMovedLeft = true;
      if (fromRow === 7 && fromCol === 7) window.whiteRookMovedRight = true;
      if (fromRow === 0 && fromCol === 0) window.blackRookMovedLeft = true;
      if (fromRow === 0 && fromCol === 7) window.blackRookMovedRight = true;
    }

    // Roque (rei move 2 colunas)
    if (String(piece).toUpperCase() === 'K' && Math.abs(toCol - fromCol) === 2) {
      const row = fromRow;
      if (piece === 'K') window.whiteHasCastled = true; else window.blackHasCastled = true;
      if (toCol > fromCol) {
        // roque curto
        window.board[row][fromCol + 1] = window.board[row][7];
        window.board[row][7] = undefined;
        if (piece === 'K') window.whiteRookMovedRight = true; else window.blackRookMovedRight = true;
      } else {
        // roque longo
        window.board[row][fromCol - 1] = window.board[row][0];
        window.board[row][0] = undefined;
        if (piece === 'K') window.whiteRookMovedLeft = true; else window.blackRookMovedLeft = true;
      }
    }
  }

  // Atualiza alvo de en passant (sincronizado)
  if (typeof window.updateEnPassantTarget === "function") {
    window.updateEnPassantTarget(piece, fromRow, toRow, toCol);
  } else {
    if (String(piece).toUpperCase() === 'P' && Math.abs(fromRow - toRow) === 2) {
      writeEP({ row: (piece === 'P' ? toRow + 1 : toRow - 1), col: toCol });
    } else {
      writeEP(null);
    }
  }

  // Histórico (só se houve deslocamento real)
  if (!sameSquare && !skipHistory) {
    try {
      const suffix = move && move.promotion ? String(move.promotion).toLowerCase() : '';
      const moveString = String.fromCharCode(97 + fromCol) + (8 - fromRow) + String.fromCharCode(97 + toCol) + (8 - toRow) + suffix;
      if (Array.isArray(window.moveHistory)) window.moveHistory.push(moveString);
    } catch (e) {}
  }

  // Re-render
  if (typeof window.renderBoard === "function") window.renderBoard();

  // ===== Promoção =====
const isPromotion =
  (piece === 'P' && toRow === 0) ||
  (piece === 'p' && toRow === 7);

if (isPromotion) {
  const promoLetter = move && move.promotion ? String(move.promotion).toLowerCase() : null;
  const map = { q:'Q', r:'R', b:'B', n:'N' };

  if (actor === 'ai') {
    const letter = promoLetter || 'q';
    const promoted = (piece === 'P') ? map[letter] : map[letter].toLowerCase();
    window.board[toRow][toCol] = promoted;
    try { writePromoPending(false); } catch(e) {}
    try { writePromoSquare(null); } catch(e) {}
    try { cleanup(); } catch(e) {}
    cleanup = () => {};
    if (typeof window.renderBoard === 'function') window.renderBoard();
  } else {
    if (promoLetter) {
      const promoted = (piece === 'P') ? map[promoLetter] : map[promoLetter].toLowerCase();
      window.board[toRow][toCol] = promoted;
      try { writePromoPending(false); } catch(e) {}
      try { writePromoSquare(null); } catch(e) {}
      try { cleanup(); } catch(e) {}
      cleanup = () => {};
      if (typeof window.renderBoard === 'function') window.renderBoard();
    } else {
      writePromoPending(true);
      writePromoSquare({ row: toRow, col: toCol });
      if (typeof window.showPromotionModal === "function") {
        window.showPromotionModal(piece === 'P' ? 'white' : 'black');
      }
      try { cleanup(); } catch(e) {}
      cleanup = () => {};
      return; // pausa até o usuário escolher no modal
    }
  }
}

  if (typeof window.resetHintHighlights === 'function') {
    try { window.resetHintHighlights(); } catch (_) {}
  }

  // Xeque/xeque-mate + troca de turno
  if (!skipTurnSwitch) {
    const opponentColor = (window.currentTurn === 'white') ? 'black' : 'white';
    if (typeof window.isCheckmate === "function" && window.isCheckmate(opponentColor, window.board)) {
      cleanup();
      return;
    }
    if (typeof window.announceCheck === "function") window.announceCheck(opponentColor);
    if (typeof window.switchTurn === "function") window.switchTurn();
  }

  cleanup();
}


  const animationState = { running: false };

  async function animatePieceVisual(from, to, piece, opts) {
    if (!from || !to) return false;
    const startRect = rectOfCell(from.row, from.col);
    const endRect = rectOfCell(to.row, to.col);
    if (!startRect || !endRect) return false;
    const float = createFloatFromCell(from.row, from.col) || createFloatFromPiece(piece, from.row, from.col);
    if (!float) return false;
    const duration = Number.isFinite(opts && opts.duration) ? opts.duration : 220;
    const easing = opts && opts.easing ? opts.easing : 'ease-out';
    const skip = !!(opts && opts.skipAnimation);
    const hideTargetUntilEnd = !!(opts && opts.hideTargetUntilEnd);
    document.body.appendChild(float);
    hideCellContent(from.row, from.col);
    if (hideTargetUntilEnd) hideCellContent(to.row, to.col);
    try {
      if (!skip) {
        const dx = endRect.x - startRect.x;
        const dy = endRect.y - startRect.y;
        if (hasWAAPI && typeof float.animate === 'function') {
          await float.animate(
            [{ transform: "translate(0,0)" }, { transform: `translate(${dx}px, ${dy}px)` }],
            { duration, easing, fill: "forwards" }
          ).finished;
        } else {
          float.style.transition = `transform ${duration}ms ${easing}`;
          await new Promise(res => {
            requestAnimationFrame(() => {
              float.style.transform = `translate(${dx}px, ${dy}px)`;
              setTimeout(res, duration + 16);
            });
          });
        }
      }
    } finally {
      showCellContent(from.row, from.col);
      if (hideTargetUntilEnd) showCellContent(to.row, to.col);
      try { float.remove(); } catch (_) {}
    }
    return true;
  }

  async function animateUndoSnapshot(snapshot, opts) {
    if (!snapshot || !snapshot.performedMove) return false;
    const move = snapshot.performedMove;
    if (!move || !move.from || !move.to) return false;

    const toRow = move.to.row;
    const toCol = move.to.col;
    const fromRow = move.from.row;
    const fromCol = move.from.col;

    const pieceAtDestination = window.board?.[toRow]?.[toCol];
    if (typeof pieceAtDestination === 'undefined') return false;

    const startRect = rectOfCell(toRow, toCol);
    const endRect = rectOfCell(fromRow, fromCol);
    if (!startRect || !endRect) return false;

    const float = createFloatFromCell(toRow, toCol) || createFloatFromPiece(pieceAtDestination, toRow, toCol);
    if (!float) return false;

    const duration = Number.isFinite(opts && opts.duration) ? opts.duration : 220;
    const easing = opts && opts.easing ? opts.easing : 'ease-out';
    const skip = !!(opts && opts.skipAnimation);

    const previousRunning = animationState.running;
    animationState.running = true;

    try {
      document.body.appendChild(float);
      hideCellContent(toRow, toCol);
      hideCellContent(fromRow, fromCol);

      if (!skip) {
        const dx = endRect.x - startRect.x;
        const dy = endRect.y - startRect.y;

        if (hasWAAPI && typeof float.animate === 'function') {
          await float.animate(
            [{ transform: "translate(0,0)" }, { transform: `translate(${dx}px, ${dy}px)` }],
            { duration, easing, fill: "forwards" }
          ).finished;
        } else {
          float.style.transition = `transform ${duration}ms ${easing}`;
          await new Promise(res => {
            requestAnimationFrame(() => {
              float.style.transform = `translate(${dx}px, ${dy}px)`;
              setTimeout(res, duration + 16);
            });
          });
        }
      }
    } finally {
      showCellContent(toRow, toCol);
      showCellContent(fromRow, fromCol);
      try { float.remove(); } catch (_) {}
      animationState.running = previousRunning;
    }

    return true;
  }

  // Exponha a função para uso no humano e pela IA
  window.animateAndApplyMove = animateAndApplyMove;
  window.applyMove = function(move, opts) {
    // Permite que a IA chame applyMove e ganhe a animação gratuitamente
    return animateAndApplyMove(move, opts);
  };
  window.animateUndoSnapshot = animateUndoSnapshot;
  window.animatePieceVisual = animatePieceVisual;

  // Instala renderização com sprites (o usuário pode comentar se não quiser)
  document.addEventListener("DOMContentLoaded", installSpriteRenderer);
})();
