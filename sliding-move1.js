/**
 * sliding-move1.js
 * Animates chess moves for the index1.html + main1.js setup (Unicode board + IA_simple).
 * Reuses the existing table-based board and keeps the default renderBoard output intact.
 */
(function () {
  'use strict';

  if (typeof window === 'undefined') return;
  if (window.__slidingMove1Ready) return;
  window.__slidingMove1Ready = true;

  const hasWAAPI = typeof Element !== 'undefined' &&
    !!Element.prototype &&
    typeof Element.prototype.animate === 'function';

  // --- helpers to keep shared globals in sync (global let bindings + window props) ---
  function readEP() {
    try {
      return (typeof enPassantTarget !== 'undefined') ? enPassantTarget : window.enPassantTarget;
    } catch (_) {
      return window.enPassantTarget;
    }
  }
  function writeEP(value) {
    try {
      if (typeof enPassantTarget !== 'undefined') enPassantTarget = value;
    } catch (_) {}
    window.enPassantTarget = value;
  }
  function readPromoPending() {
    try {
      return (typeof promotionPending !== 'undefined') ? promotionPending : window.promotionPending;
    } catch (_) {
      return window.promotionPending;
    }
  }
  function writePromoPending(value) {
    try {
      if (typeof promotionPending !== 'undefined') promotionPending = value;
    } catch (_) {}
    window.promotionPending = value;
  }
  function readPromoSquare() {
    try {
      return (typeof promotionSquare !== 'undefined') ? promotionSquare : window.promotionSquare;
    } catch (_) {
      return window.promotionSquare;
    }
  }
  function writePromoSquare(value) {
    try {
      if (typeof promotionSquare !== 'undefined') promotionSquare = value;
    } catch (_) {}
    window.promotionSquare = value;
  }

  function cloneBoardState(boardState) {
    if (!Array.isArray(boardState)) return [];
    return boardState.map(row => Array.isArray(row) ? row.slice() : new Array(8));
  }

  function getUndoStack() {
    if (!Array.isArray(window.__undoStack)) {
      window.__undoStack = [];
    }
    return window.__undoStack;
  }

  function getRedoStack() {
    if (!Array.isArray(window.__redoStack)) {
      window.__redoStack = [];
    }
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

  // --- DOM helpers ---
  function getCell(row, col) {
    const table = document.querySelector('.chessboard');
    if (!table) return null;
    const rows = table.querySelectorAll('tr');
    const tr = rows[row];
    return tr ? tr.children[col] : null;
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

    const float = document.createElement('div');
    float.className = 'piece-float';

    const sprite = cell.querySelector('.sprite');
    if (sprite) {
      const clone = sprite.cloneNode(true);
      clone.style.width = '100%';
      clone.style.height = '100%';
      clone.style.transform = 'none';
      float.appendChild(clone);
    } else {
      const span = document.createElement('span');
      span.textContent = cell.textContent;
      const style = window.getComputedStyle(cell);
      span.style.fontSize = style.fontSize || '36px';
      span.style.lineHeight = '1';
      span.style.display = 'flex';
      span.style.alignItems = 'center';
      span.style.justifyContent = 'center';
      float.appendChild(span);
    }

    const rect = cell.getBoundingClientRect();
    float.style.position = 'fixed';
    float.style.left = rect.left + 'px';
    float.style.top = rect.top + 'px';
    float.style.width = rect.width + 'px';
    float.style.height = rect.height + 'px';
    float.style.pointerEvents = 'none';
    float.style.willChange = 'transform';
    float.style.zIndex = '9999';
    return float;
  }

  function hideCellContent(row, col) {
    const cell = getCell(row, col);
    if (!cell) return;
    const el = cell.querySelector('.sprite') || cell.firstElementChild;
    if (el) el.style.visibility = 'hidden';
  }

  function showCellContent(row, col) {
    const cell = getCell(row, col);
    if (!cell) return;
    const el = cell.querySelector('.sprite') || cell.firstElementChild;
    if (el) el.style.visibility = '';
  }

  const PIECE_CLASS = {
    'K': 'wk', 'Q': 'wq', 'R': 'wr', 'B': 'wb', 'N': 'wn', 'P': 'wp',
    'k': 'bk', 'q': 'bq', 'r': 'br', 'b': 'bb', 'n': 'bn', 'p': 'bp'
  };

  const PROMOTION_MAP = { q: 'Q', r: 'R', b: 'B', n: 'N' };

  function installSpriteRenderer() {
    if (typeof window.renderBoard !== 'function') return;
    if (window.renderBoard && window.renderBoard.__spriteWrapped) return;

    const originalRender = window.renderBoard;

    function renderWithSprites() {
      originalRender();

      const table = document.querySelector('.chessboard');
      if (!table || !window.board) return;

      const rows = table.querySelectorAll('tr');
      for (let i = 0; i < rows.length; i++) {
        const rowEl = rows[i];
        for (let j = 0; j < rowEl.children.length; j++) {
          const cell = rowEl.children[j];
          const piece = window.board?.[i]?.[j];

          cell.innerHTML = '';
          if (piece !== undefined) {
            const div = document.createElement('div');
            const cls = PIECE_CLASS[piece];
            if (cls) {
              div.className = 'sprite sprite-' + cls;
            } else {
              // fallback para unicode se algo não mapear
              div.textContent = (window.getPieceUnicode ? window.getPieceUnicode(piece) : '') || '';
              div.style.display = 'flex';
              div.style.alignItems = 'center';
              div.style.justifyContent = 'center';
              div.style.fontSize = '36px';
              div.style.lineHeight = '1';
            }
            cell.appendChild(div);
          }
        }
      }
    }

    renderWithSprites.__spriteWrapped = true;
    renderWithSprites.__originalRender = originalRender;

    window.renderBoard = renderWithSprites;

    try { renderWithSprites(); } catch (_) {}
  }

  // lightweight base style for the floating piece
  (function injectBaseStyles() {
    const css = `
      .sprite { width: 100%; height: 100%; background-repeat: no-repeat; background-position: center; background-size: contain; }
      .piece-float { filter: drop-shadow(0 2px 4px rgba(0,0,0,0.25)); }
    `;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
  })();

  /**
   * Applies a move to the shared board state, animating the displacement when possible.
   * move: { from:{row,col}, to:{row,col}, piece?:string }
   * opts: { duration?:number, easing?:string, skipAnimation?:boolean }
   */
  async function animateAndApplyMove(move, opts) {
    opts = opts || {};
    const actor = (opts && typeof opts.actor === 'string') ? opts.actor : 'human';
    const duration = Number.isFinite(opts.duration) ? opts.duration : 220;
    const easing = opts.easing || 'ease-out';
    const skip = !!opts.skipAnimation;

    if (!window.board) throw new Error('board inexistente');

    const fromRow = move.from.row;
    const fromCol = move.from.col;
    const toRow = move.to.row;
    const toCol = move.to.col;
    const piece = (typeof move.piece === 'string') ? move.piece : window.board?.[fromRow]?.[fromCol];
    const promotion = (move && typeof move.promotion !== 'undefined' && move.promotion !== null)
      ? String(move.promotion)
      : null;
    if (typeof piece === 'undefined') return;
    const sameSquare = (fromRow === toRow && fromCol === toCol);

    if (!sameSquare) {
      const metaMove = {
        from: { row: fromRow, col: fromCol },
        to: { row: toRow, col: toCol },
        piece,
        promotion,
        captured: window.board?.[toRow]?.[toCol],
        actor
      };
      pushUndoSnapshot(metaMove);
    }

    let cleanup = () => {};
    if (!skip && !sameSquare) {
      const fromRect = rectOfCell(fromRow, fromCol);
      const toRect = rectOfCell(toRow, toCol);
      if (fromRect && toRect) {
        const float = createFloatFromCell(fromRow, fromCol);
        if (float) {
          document.body.appendChild(float);
          hideCellContent(fromRow, fromCol);
          const captured = window.board[toRow]?.[toCol] !== undefined;
          if (captured) hideCellContent(toRow, toCol);

          const dx = toRect.x - fromRect.x;
          const dy = toRect.y - fromRect.y;

          if (hasWAAPI && typeof float.animate === 'function') {
            await float.animate(
              [{ transform: 'translate(0,0)' }, { transform: `translate(${dx}px, ${dy}px)` }],
              { duration, easing, fill: 'forwards' }
            ).finished;
          } else {
            float.style.transition = `transform ${duration}ms ${easing}`;
            await new Promise(resolve => {
              requestAnimationFrame(() => {
                float.style.transform = `translate(${dx}px, ${dy}px)`;
                setTimeout(resolve, duration + 16);
              });
            });
          }

          cleanup = () => {
            try { float.remove(); } catch (_) {}
            showCellContent(fromRow, fromCol);
            showCellContent(toRow, toCol);
          };
        }
      }
    }

    if (sameSquare) {
      window.board[toRow][toCol] = piece ?? window.board[toRow][toCol];
    } else {
      const originalDestination = window.board[toRow][toCol];
      window.board[toRow][toCol] = piece;
      window.board[fromRow][fromCol] = undefined;
      const capturedPiece = originalDestination;

      if (capturedPiece === 'R') {
        if (toRow === 7 && toCol === 0) {
          try { if (typeof whiteRookMovedLeft !== 'undefined') whiteRookMovedLeft = true; } catch (_) {}
          window.whiteRookMovedLeft = true;
        }
        if (toRow === 7 && toCol === 7) {
          try { if (typeof whiteRookMovedRight !== 'undefined') whiteRookMovedRight = true; } catch (_) {}
          window.whiteRookMovedRight = true;
        }
      }

      const ep = readEP();
      if (String(piece).toUpperCase() === 'P' && ep && toRow === ep.row && toCol === ep.col) {
        const captureRow = (piece === 'P') ? toRow + 1 : toRow - 1;
        window.board[captureRow][toCol] = undefined;
      }

      if (String(piece).toUpperCase() === 'K') {
        if (piece === 'K') {
          try { if (typeof whiteKingMoved !== 'undefined') whiteKingMoved = true; } catch (_) {}
          window.whiteKingMoved = true;
        } else {
          try { if (typeof blackKingMoved !== 'undefined') blackKingMoved = true; } catch (_) {}
          window.blackKingMoved = true;
        }
      }

      if (String(piece).toUpperCase() === 'R') {
        if (fromRow === 7 && fromCol === 0) {
          try { if (typeof whiteRookMovedLeft !== 'undefined') whiteRookMovedLeft = true; } catch (_) {}
          window.whiteRookMovedLeft = true;
        }
        if (fromRow === 7 && fromCol === 7) {
          try { if (typeof whiteRookMovedRight !== 'undefined') whiteRookMovedRight = true; } catch (_) {}
          window.whiteRookMovedRight = true;
        }
        if (fromRow === 0 && fromCol === 0) {
          try { if (typeof blackRookMovedLeft !== 'undefined') blackRookMovedLeft = true; } catch (_) {}
          window.blackRookMovedLeft = true;
        }
        if (fromRow === 0 && fromCol === 7) {
          try { if (typeof blackRookMovedRight !== 'undefined') blackRookMovedRight = true; } catch (_) {}
          window.blackRookMovedRight = true;
        }
      }

      if (String(piece).toUpperCase() === 'K' && Math.abs(toCol - fromCol) === 2) {
        const row = fromRow;
        if (piece === 'K') {
          try { if (typeof whiteHasCastled !== 'undefined') whiteHasCastled = true; } catch (_) {}
          window.whiteHasCastled = true;
        } else {
          try { if (typeof blackHasCastled !== 'undefined') blackHasCastled = true; } catch (_) {}
          window.blackHasCastled = true;
        }
        if (toCol > fromCol) {
          window.board[row][fromCol + 1] = window.board[row][7];
          window.board[row][7] = undefined;
          if (piece === 'K') {
            try { if (typeof whiteRookMovedRight !== 'undefined') whiteRookMovedRight = true; } catch (_) {}
            window.whiteRookMovedRight = true;
          } else {
            try { if (typeof blackRookMovedRight !== 'undefined') blackRookMovedRight = true; } catch (_) {}
            window.blackRookMovedRight = true;
          }
        } else {
          window.board[row][fromCol - 1] = window.board[row][0];
          window.board[row][0] = undefined;
          if (piece === 'K') {
            try { if (typeof whiteRookMovedLeft !== 'undefined') whiteRookMovedLeft = true; } catch (_) {}
            window.whiteRookMovedLeft = true;
          } else {
            try { if (typeof blackRookMovedLeft !== 'undefined') blackRookMovedLeft = true; } catch (_) {}
            window.blackRookMovedLeft = true;
          }
        }
      }
    }

    if (typeof window.updateEnPassantTarget === 'function') {
      window.updateEnPassantTarget(piece, fromRow, toRow, toCol);
    } else {
      if (String(piece).toUpperCase() === 'P' && Math.abs(fromRow - toRow) === 2) {
        writeEP({ row: (piece === 'P' ? toRow + 1 : toRow - 1), col: toCol });
      } else {
        writeEP(null);
      }
    }

    if (!sameSquare) {
      try {
        const suffix = promotion ? promotion.toLowerCase() : '';
        const historyEntry =
          String.fromCharCode(97 + fromCol) + (8 - fromRow) +
          String.fromCharCode(97 + toCol) + (8 - toRow) + suffix;
        if (!Array.isArray(window.moveHistory)) window.moveHistory = [];
        window.moveHistory.push(historyEntry);
        try {
          if (typeof moveHistory !== 'undefined' && moveHistory !== window.moveHistory) {
            moveHistory = window.moveHistory;
          }
        } catch (_) {}
      } catch (_) {}
    }

    if (typeof window.renderBoard === 'function') window.renderBoard();

    const isPromotion =
      (piece === 'P' && toRow === 0) ||
      (piece === 'p' && toRow === 7);

    if (isPromotion) {
      const desired = promotion ? promotion.toLowerCase() : null;
      const mapKey = desired && PROMOTION_MAP[desired] ? desired : 'q';
      const promotedPiece = (piece === 'P')
        ? PROMOTION_MAP[mapKey]
        : PROMOTION_MAP[mapKey].toLowerCase();

      if (actor === 'ai' || (promotion && PROMOTION_MAP[mapKey])) {
        window.board[toRow][toCol] = promotedPiece;
        writePromoPending(false);
        writePromoSquare(null);
        const done = cleanup;
        cleanup = () => {};
        done();
        if (typeof window.renderBoard === 'function') window.renderBoard();
      } else {
        writePromoPending(true);
        writePromoSquare({ row: toRow, col: toCol });
        if (typeof window.showPromotionModal === 'function') {
          window.showPromotionModal(piece === 'P' ? 'white' : 'black');
        }
        cleanup();
        return;
      }
    }

    const opponentColor = (window.currentTurn === 'white') ? 'black' : 'white';
    if (typeof window.isCheckmate === 'function' && window.isCheckmate(opponentColor, window.board)) {
      cleanup();
      return;
    }
    if (typeof window.announceCheck === 'function') window.announceCheck(opponentColor);
    if (typeof window.switchTurn === 'function') window.switchTurn();

    cleanup();
  }

  const animationState = { running: false };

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

    const float = createFloatFromCell(toRow, toCol);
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
            [{ transform: 'translate(0,0)' }, { transform: `translate(${dx}px, ${dy}px)` }],
            { duration, easing, fill: 'forwards' }
          ).finished;
        } else {
          float.style.transition = `transform ${duration}ms ${easing}`;
          await new Promise(resolve => {
            requestAnimationFrame(() => {
              float.style.transform = `translate(${dx}px, ${dy}px)`;
              setTimeout(resolve, duration + 16);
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

  function patchMakeMove() {
    if (typeof window.makeMove !== 'function') return;
    if (window.makeMove.__slidingPatched) return;

    const originalMakeMove = window.makeMove;

    window.makeMove = async function patchedMakeMove(row, col) {
      try {
        if (typeof window.currentTurn === 'string') currentTurn = window.currentTurn;
      } catch (_) {}
      try {
        if (Array.isArray(window.moveHistory) && typeof moveHistory !== 'undefined' && moveHistory !== window.moveHistory) {
          moveHistory = window.moveHistory;
        }
      } catch (_) {}

      if (typeof gameOver !== 'undefined' && gameOver) return;
      if (readPromoPending()) return;
      if (animationState.running) return;

      const boardRef = window.board || board;
      if (!boardRef) {
        return originalMakeMove(row, col);
      }

      if (typeof selectedPiece !== 'undefined' && selectedPiece !== null) {
        const fromRow = selectedPiece.row;
        const fromCol = selectedPiece.col;
        const piece = boardRef?.[fromRow]?.[fromCol];

        if (fromRow === row && fromCol === col) {
          selectedPiece = null;
          if (typeof window.updateGameMessage === 'function' && typeof currentTurn !== 'undefined') {
            window.updateGameMessage(`Turno das ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}`);
          }
          if (typeof window.renderBoard === 'function') window.renderBoard();
          return;
        }

        const clickedPiece = boardRef?.[row]?.[col];
        if (clickedPiece !== undefined) {
          const isWhitePiece = clickedPiece === clickedPiece.toUpperCase();
          const isPlayerTurnWhite = (typeof currentTurn !== 'undefined') ? currentTurn === 'white' : window.currentTurn === 'white';
          if ((isWhitePiece && isPlayerTurnWhite) || (!isWhitePiece && !isPlayerTurnWhite)) {
            selectedPiece = { row, col };
            if (typeof window.renderBoard === 'function') window.renderBoard();
            return;
          }
        }

        if (typeof window.isLegalMove === 'function' && piece !== undefined &&
          window.isLegalMove(piece, fromRow, fromCol, row, col, boardRef)) {

          const moveString = String.fromCharCode(97 + fromCol) + (8 - fromRow) +
            String.fromCharCode(97 + col) + (8 - row);

          selectedPiece = null;
          animationState.running = true;
          try {
            if (typeof ply !== 'undefined') {
              ply++;
              window.ply = ply;
            }
          } catch (_) {}
          try {
            await animateAndApplyMove(
              { from: { row: fromRow, col: fromCol }, to: { row, col }, piece },
              { duration: 260, easing: 'ease-in-out' }
            );
            if (typeof window.resetHintHighlights === 'function') {
              try { window.resetHintHighlights(); } catch (_) {}
            }
            try {
              if (typeof window.moveHistory === 'undefined') window.moveHistory = [];
              if (typeof moveHistory !== 'undefined' && moveHistory !== window.moveHistory) {
                moveHistory = window.moveHistory;
              }
              const hist = Array.isArray(window.moveHistory) ? window.moveHistory : moveHistory;
              if (Array.isArray(hist) && hist.length > 0) {
                console.log(`Brancas jogaram: ${moveString}`);
                console.log(`Historico completo: ${hist.join(', ')}`);
              }
            } catch (_) {}
          } finally {
            animationState.running = false;
          }
          return;
        } else {
          console.log('Movimento invalido para a peca selecionada.');
          return;
        }
      }

      const piece = boardRef?.[row]?.[col];
      if (piece !== undefined) {
        const isWhitePiece = piece === piece.toUpperCase();
        const isPlayerTurnWhite = (typeof currentTurn !== 'undefined') ? currentTurn === 'white' : window.currentTurn === 'white';
        if ((isWhitePiece && isPlayerTurnWhite) || (!isWhitePiece && !isPlayerTurnWhite)) {
          const kingInCheck = (typeof window.isKingInCheck === 'function' && typeof currentTurn !== 'undefined')
            ? window.isKingInCheck(currentTurn, boardRef)
            : false;
          if (kingInCheck && piece.toUpperCase() !== 'K') {
            console.log('Rei em xeque! Voce deve mover o rei ou bloquear o ataque.');
          }
          selectedPiece = { row, col };
          if (typeof window.renderBoard === 'function') window.renderBoard();
        } else {
          console.log('Nao e o seu turno!');
        }
      }
    };

    window.makeMove.__slidingPatched = true;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', patchMakeMove);
  } else {
    patchMakeMove();
  }

  window.animateAndApplyMove = animateAndApplyMove;
  window.applyMove = function (move, opts) {
    return animateAndApplyMove(move, opts);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installSpriteRenderer);
  } else {
    installSpriteRenderer();
  }

  window.animateUndoSnapshot = animateUndoSnapshot;
})();
