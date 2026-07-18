
// sliding-move.js — animação de lances + promoção imediata (AI) + proteções
(function () {
  'use strict';

  // ===== Helpers de DOM =====
  const hasWAAPI = typeof Element !== 'undefined' && !!Element.prototype.animate;

  function boardTable() {
    return document.getElementById('chessboard');
  }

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
    return {
      x: r.left + window.scrollX,
      y: r.top  + window.scrollY,
      width: r.width,
      height: r.height
    };
  }

  function createFloatFromCell(row, col) {
    const td = cellAt(row, col);
    if (!td) return null;
    const rect = rectOfCell(row, col);
    if (!rect) return null;

    const float = document.createElement('div');
    float.className = 'floating-piece';
    float.style.position = 'absolute';
    float.style.left = rect.x + 'px';
    float.style.top = rect.y + 'px';
    float.style.width = rect.width + 'px';
    float.style.height = rect.height + 'px';
    float.style.pointerEvents = 'none';
    float.style.willChange = 'transform';
    float.style.zIndex = '9999';

    // Copia aparência da célula (peças via background-image ou child)
    try {
      const cs = getComputedStyle(td);
      float.style.backgroundImage = cs.backgroundImage;
      float.style.backgroundSize = cs.backgroundSize;
      float.style.backgroundRepeat = cs.backgroundRepeat;
      float.style.backgroundPosition = cs.backgroundPosition;
    } catch (_) {}

    // Se houver conteúdo interno (ex.: <img>), clona
    if (td.innerHTML && td.innerHTML.trim()) {
      const wrapper = document.createElement('div');
      wrapper.style.width = '100%';
      wrapper.style.height = '100%';
      wrapper.style.display = 'grid';
      wrapper.style.placeItems = 'center';
      wrapper.innerHTML = td.innerHTML;
      // Evita que imagens copiem IDs/eventos
      wrapper.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      float.appendChild(wrapper);
    }

    return float;
  }

  function hideCellContent(row, col) {
    const td = cellAt(row, col);
    if (!td) return;
    td.style.visibility = 'hidden'; // evita "flash branco" mantendo o layout
  }

  function showCellContent(row, col) {
    const td = cellAt(row, col);
    if (!td) return;
    td.style.visibility = 'visible';
  }

  // ===== Helpers de estado =====
  function readEP() {
    // usa a variável global já usada pelo seu main.js
    return (typeof window.enPassantTarget !== 'undefined') ? window.enPassantTarget : null;
  }
  function writeEP(val) {
    window.enPassantTarget = val || null;
  }
  function writePromoPending(val) {
    window.promotionPending = !!val;
  }
  function writePromoSquare(sq) {
    window.promotionSquare = sq || null;
  }

  // ===== Função principal: anima e aplica o lance =====
  async function animateAndApplyMove(move, opts) {
    opts = opts || {};
    const duration = Number.isFinite(opts.duration) ? opts.duration : 220;
    const easing = opts.easing || 'ease-out';
    const skip = !!opts.skipAnimation;

    if (!window.board) throw new Error('board inexistente');
    const fromRow = move.from.row, fromCol = move.from.col;
    const toRow   = move.to.row,   toCol   = move.to.col;
    const piece   = move.piece || window.board[fromRow][fromCol];

    // ===== Animação (se houver DOM) =====
    let cleanup = () => {};
    if (!skip) {
      const fromRect = rectOfCell(fromRow, fromCol);
      const toRect   = rectOfCell(toRow, toCol);
      if (fromRect && toRect) {
        const float = createFloatFromCell(fromRow, fromCol);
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
            try { float.remove(); } catch (_){}
            showCellContent(fromRow, fromCol);
            showCellContent(toRow, toCol);
          };
        }
      }
    }

    // ======= Aplica o lance no estado =======
    const originalDestinationPiece = window.board[toRow][toCol];
    window.board[toRow][toCol] = piece;
    window.board[fromRow][fromCol] = undefined;
    const capturedPiece = originalDestinationPiece;

    // Flags de torre capturada (roques futuros legais)
    if (capturedPiece === 'R') {
      if (toRow === 7 && toCol === 0) window.whiteRookMovedLeft = true;
      if (toRow === 7 && toCol === 7) window.whiteRookMovedRight = true;
    }

    // En Passant
    const EP = readEP();
    if (String(piece).toUpperCase() === 'P' && EP && toRow === EP.row && toCol === EP.col) {
      const captureRow = piece === 'P' ? toRow + 1 : toRow - 1;
      window.board[captureRow][toCol] = undefined;
    }

    // Atualiza alvo de en passant
    if (typeof window.updateEnPassantTarget === 'function') {
      window.updateEnPassantTarget(piece, fromRow, toRow, toCol);
    } else {
      if (String(piece).toUpperCase() === 'P' && Math.abs(fromRow - toRow) === 2) {
        writeEP({ row: (piece === 'P' ? toRow + 1 : toRow - 1), col: toCol });
      } else {
        writeEP(null);
      }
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

    // Roque: rei move duas colunas
    if (String(piece).toUpperCase() === 'K' && Math.abs(toCol - fromCol) === 2) {
      const row = fromRow;
      if (piece === 'K') window.whiteHasCastled = true; else window.blackHasCastled = true;
      if (toCol > fromCol) {
        // roque curto
        if (window.board[row][fromCol + 1] === undefined) {
          window.board[row][fromCol + 1] = window.board[row][7];
          window.board[row][7] = undefined;
        } else {
          console.warn('Destino da torre no roque curto não está vazio — mantendo torre no lugar.');
        }
        if (piece === 'K') window.whiteRookMovedRight = true; else window.blackRookMovedRight = true;
      } else {
        // roque longo
        if (window.board[row][fromCol - 1] === undefined) {
          window.board[row][fromCol - 1] = window.board[row][0];
          window.board[row][0] = undefined;
        } else {
          console.warn('Destino da torre no roque longo não está vazio — mantendo torre no lugar.');
        }
        if (piece === 'K') window.whiteRookMovedLeft = true; else window.blackRookMovedLeft = true;
      }
    }

    // Histórico (UCI simples + sufixo de promoção se houver)
    try {
      const suffix = move && move.promotion ? String(move.promotion).toLowerCase() : '';
      const moveString =
        String.fromCharCode(97 + fromCol) + (8 - fromRow) +
        String.fromCharCode(97 + toCol)   + (8 - toRow) + suffix;
      if (Array.isArray(window.moveHistory)) window.moveHistory.push(moveString);
    } catch (e) {}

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

        // 🔑 Remove overlay e reexibe origem/destino antes de renderizar
        try { cleanup(); } catch (_) {}
        cleanup = () => {};

        if (typeof window.renderBoard === 'function') window.renderBoard();
      } else {
        if (promoLetter) {
          const promoted = (piece === 'P') ? map[promoLetter] : map[promoLetter].toLowerCase();
          window.board[toRow][toCol] = promoted;

          try { cleanup(); } catch (_) {}
          cleanup = () => {};

          if (typeof window.renderBoard === 'function') window.renderBoard();
        } else {
          writePromoPending(true);
          writePromoSquare({ row: toRow, col: toCol });
          if (typeof window.showPromotionModal === 'function') {
            window.showPromotionModal(piece === 'P' ? 'white' : 'black');
          }

          // Remove o overlay para não "sumir" a casa enquanto o modal está aberto
          try { cleanup(); } catch (_) {}
          cleanup = () => {};

          return; // pausa até o usuário escolher no modal
        }
      }
    }

    // Xeque/xeque-mate + troca de turno
    const opponentColor = (window.currentTurn === 'white') ? 'black' : 'white';
    if (typeof window.isCheckmate === 'function' && window.isCheckmate(opponentColor, window.board)) {
      try { cleanup(); } catch (_){}
      return; // jogo encerrado
    }
    if (typeof window.announceCheck === 'function') window.announceCheck(opponentColor);
    if (typeof window.switchTurn === 'function') window.switchTurn();

    // Render final (se já não fizemos pela promoção)
    if (typeof window.renderBoard === 'function') window.renderBoard();

    try { cleanup(); } catch (_){}
  }

  // exporta global
  window.animateAndApplyMove = animateAndApplyMove;
})();
