// sliding-move.js — animação de lances + promoção imediata (IA) + cburnett sprites
(function () {
  'use strict';

  // ===== CONFIG =====
  // Pasta e extensão do kit cburnett
  const PIECES_BASE = 'cburnett/';   // ajuste se estiver em outro caminho (ex.: './cburnett/')
  const PIECES_EXT  = 'svg';         // 'svg' ou 'png'

  // ===== Helpers =====
  const hasWAAPI = typeof Element !== 'undefined' && !!Element.prototype.animate;

  function boardTable() { return document.getElementById('chessboard'); }

  function cellAt(row, col) {
    const tbl = boardTable();
    if (!tbl) return null;
    const tr = tbl.rows && tbl.rows[row];
    if (!tr) return null;
    return tr.cells && tr.cells[col] ? tr.cells[col] : null;
  }

  function rectOfCell(row, col) {
    const td = cellAt(row, col);
    if (!td) return null;
    const r = td.getBoundingClientRect();
    return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };
  }

  function pieceSpriteCode(piece) {
    if (!piece) return null;
    const isWhite = piece === piece.toUpperCase();
    const letter  = piece.toUpperCase();
    const map = { K: 'K', Q: 'Q', R: 'R', B: 'B', N: 'N', P: 'P' };
    if (!map[letter]) return null;
    return (isWhite ? 'w' : 'b') + map[letter]; // ex.: wP, bQ
  }

  function makePieceImg(piece, w, h) {
    const code = pieceSpriteCode(piece);
    if (!code) return null;
    const img = document.createElement('img');
    img.src = `${PIECES_BASE}${code}.${PIECES_EXT}`;
    img.alt = code;
    img.draggable = false;
    img.style.width = (w || '100%');
    img.style.height = (h || '100%');
    img.style.objectFit = 'contain';
    img.style.userSelect = 'none';
    return img;
  }

  function createFloatFromPiece(row, col, piece) {
    const rect = rectOfCell(row, col);
    if (!rect) return null;
    const float = document.createElement('div');
    float.className = 'floating-piece';
    float.style.position = 'absolute';
    float.style.left = rect.x + 'px';
    float.style.top  = rect.y + 'px';
    float.style.width = rect.width + 'px';
    float.style.height = rect.height + 'px';
    float.style.pointerEvents = 'none';
    float.style.willChange = 'transform';
    float.style.zIndex = '9999';
    // Sombra sutil (opcional)
    float.style.filter = 'drop-shadow(0 2px 2px rgba(0,0,0,.2))';
    const img = makePieceImg(piece, '100%', '100%');
    if (!img) return null;
    float.appendChild(img);
    return float;
  }

  function hideCellContent(row, col) {
    const td = cellAt(row, col);
    if (!td) return;
    td.style.visibility = 'hidden';
  }
  function showCellContent(row, col) {
    const td = cellAt(row, col);
    if (!td) return;
    td.style.visibility = 'visible';
  }

  // EP helpers (compatível com seu main.js)
  function readEP() { return (typeof window.enPassantTarget !== 'undefined') ? window.enPassantTarget : null; }
  function writeEP(val) { window.enPassantTarget = val || null; }
  function writePromoPending(val) { window.promotionPending = !!val; }
  function writePromoSquare(sq) { window.promotionSquare = sq || null; }

  // ===== Função principal =====
  async function animateAndApplyMove(move, opts) {
    opts = opts || {};
    const duration = Number.isFinite(opts.duration) ? opts.duration : 220;
    const easing = opts.easing || 'ease-out';
    const skip = !!opts.skipAnimation;

    if (!window.board) throw new Error('board inexistente');
    const fromRow = move.from.row, fromCol = move.from.col;
    const toRow   = move.to.row,   toCol   = move.to.col;
    const piece   = move.piece || window.board[fromRow][fromCol];

    // ===== Animação =====
    let cleanup = () => {};
    if (!skip) {
      const fromRect = rectOfCell(fromRow, fromCol);
      const toRect   = rectOfCell(toRow, toCol);
      if (fromRect && toRect) {
        const float = createFloatFromPiece(fromRow, fromCol, piece);
        if (float) {
          document.body.appendChild(float);
          hideCellContent(fromRow, fromCol);
          const captured = window.board[toRow][toCol] !== undefined;
          if (captured) hideCellContent(toRow, toCol);

          const dx = (toRect.x - fromRect.x);
          const dy = (toRect.y - fromRect.y);

          if (hasWAAPI) {
            await float.animate(
              [{ transform: 'translate(0,0)' }, { transform: `translate(${dx}px, ${dy}px)` }],
              { duration, easing, fill: 'forwards' }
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
            try { float.remove(); } catch(_){}
            showCellContent(fromRow, fromCol);
            showCellContent(toRow, toCol);
          };
        }
      }
    }

    // ===== Aplica no estado =====
    const originalDestinationPiece = window.board[toRow][toCol];
    window.board[toRow][toCol] = piece;
    window.board[fromRow][fromCol] = undefined;
    const capturedPiece = originalDestinationPiece;

    // Torre capturada (roque)
    if (capturedPiece === 'R') {
      if (toRow === 7 && toCol === 0) window.whiteRookMovedLeft = true;
      if (toRow === 7 && toCol === 7) window.whiteRookMovedRight = true;
    }

    // En passant
    const EP = readEP();
    if (String(piece).toUpperCase() === 'P' && EP && toRow === EP.row && toCol === EP.col) {
      const captureRow = piece === 'P' ? toRow + 1 : toRow - 1;
      window.board[captureRow][toCol] = undefined;
    }

    // EP alvo
    if (typeof window.updateEnPassantTarget === 'function') {
      window.updateEnPassantTarget(piece, fromRow, toRow, toCol);
    } else {
      if (String(piece).toUpperCase() === 'P' && Math.abs(fromRow - toRow) === 2) {
        writeEP({ row: (piece === 'P' ? toRow + 1 : toRow - 1), col: toCol });
      } else {
        writeEP(null);
      }
    }

    // Flags rei/torre
    if (String(piece).toUpperCase() === 'K') {
      if (piece === 'K') window.whiteKingMoved = true; else window.blackKingMoved = true;
    }
    if (String(piece).toUpperCase() === 'R') {
      if (fromRow === 7 && fromCol === 0) window.whiteRookMovedLeft = true;
      if (fromRow === 7 && fromCol === 7) window.whiteRookMovedRight = true;
      if (fromRow === 0 && fromCol === 0) window.blackRookMovedLeft = true;
      if (fromRow === 0 && fromCol === 7) window.blackRookMovedRight = true;
    }

    // Roque
    if (String(piece).toUpperCase() === 'K' && Math.abs(toCol - fromCol) === 2) {
      const row = fromRow;
      if (piece === 'K') window.whiteHasCastled = true; else window.blackHasCastled = true;
      if (toCol > fromCol) {
        if (window.board[row][fromCol + 1] === undefined) {
          window.board[row][fromCol + 1] = window.board[row][7];
          window.board[row][7] = undefined;
        }
        if (piece === 'K') window.whiteRookMovedRight = true; else window.blackRookMovedRight = true;
      } else {
        if (window.board[row][fromCol - 1] === undefined) {
          window.board[row][fromCol - 1] = window.board[row][0];
          window.board[row][0] = undefined;
        }
        if (piece === 'K') window.whiteRookMovedLeft = true; else window.blackRookMovedLeft = true;
      }
    }

    // Histórico (com sufixo de promoção)
    try {
      const suffix = move && move.promotion ? String(move.promotion).toLowerCase() : '';
      const moveString =
        String.fromCharCode(97 + fromCol) + (8 - fromRow) +
        String.fromCharCode(97 + toCol)   + (8 - toRow) + suffix;
      if (Array.isArray(window.moveHistory)) window.moveHistory.push(moveString);
    } catch(_){}

    // ===== Promoção =====
    const isPromotion =
      (piece === 'P' && toRow === 0) ||
      (piece === 'p' && toRow === 7);

    if (isPromotion) {
      const actor = (opts && opts.actor) || 'human'; // 'human' | 'ai'
      const promoLetter = move && move.promotion ? String(move.promotion).toLowerCase() : null;
      const map = { q: 'Q', r: 'R', b: 'B', n: 'N' };

      if (actor === 'ai') {
        const letter = promoLetter || 'q';
        const promoted = (piece === 'P') ? map[letter] : map[letter].toLowerCase();
        window.board[toRow][toCol] = promoted;

        // 🔑 Remover overlay e reexibir as células antes de renderizar
        try { cleanup(); } catch(_){}
        cleanup = () => {};

        if (typeof window.renderBoard === 'function') window.renderBoard();
      } else {
        if (promoLetter) {
          const promoted = (piece === 'P') ? map[promoLetter] : map[promoLetter].toLowerCase();
          window.board[toRow][toCol] = promoted;

          try { cleanup(); } catch(_){}
          cleanup = () => {};

          if (typeof window.renderBoard === 'function') window.renderBoard();
        } else {
          writePromoPending(true);
          writePromoSquare({ row: toRow, col: toCol });
          if (typeof window.showPromotionModal === 'function') {
            window.showPromotionModal(piece === 'P' ? 'white' : 'black');
          }
          // não deixe a casa invisível enquanto o modal está aberto
          try { cleanup(); } catch(_){}
          cleanup = () => {};
          return; // pausa até o usuário escolher
        }
      }
    }

    // Xeque/turno
    const opponentColor = (window.currentTurn === 'white') ? 'black' : 'white';
    if (typeof window.isCheckmate === 'function' && window.isCheckmate(opponentColor, window.board)) {
      try { cleanup(); } catch(_){}
      return;
    }
    if (typeof window.announceCheck === 'function') window.announceCheck(opponentColor);
    if (typeof window.switchTurn === 'function') window.switchTurn();

    // Render final
    if (typeof window.renderBoard === 'function') window.renderBoard();
    try { cleanup(); } catch(_){}
  }

  // Exporta global
  window.animateAndApplyMove = animateAndApplyMove;
})();
