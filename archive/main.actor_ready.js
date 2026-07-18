// main.actor_ready.js
// Patches to ensure applyMove forwards {actor} and that human promotion handler is safe.
(function(){
  // Ensure a robust applyMove that forwards opts (and infers actor if missing)
  const animateFn = window.animateAndApplyMove;
  window.applyMove = async function(move, opts = {}){
    const actor = opts.actor || (window.currentTurn === 'black' ? 'ai' : 'human');
    if (typeof animateFn === 'function'){
      return animateFn(move, { ...opts, actor });
    }
    // fallback: apply instantly (no animation)
    if (!window.board) return;
    const p = move.piece || (window.board?.[move.from.row]?.[move.from.col]);
    window.board[move.to.row][move.to.col] = p;
    window.board[move.from.row][move.from.col] = undefined;
    if (typeof window.renderBoard === 'function') window.renderBoard();
    if (typeof window.switchTurn === 'function') window.switchTurn();
  };

  // Safe human promotion choice handler (no parameter redeclaration)
  window.handlePromotionChoice = function(chosen){
    const sq = (typeof window.promotionSquare !== 'undefined' && window.promotionSquare)
             ? window.promotionSquare
             : (typeof promotionSquare !== 'undefined' ? promotionSquare : null);
    if (!sq) return;

    const isWhite = window.currentTurn === 'white';
    const piece = isWhite ? String(chosen).toUpperCase() : String(chosen).toLowerCase();

    if (window.board) {
      window.board[sq.row][sq.col] = piece;
    }

    if (typeof window.closePromotionModal === 'function') window.closePromotionModal();
    try { window.promotionPending = false; } catch(e){}
    try { window.promotionSquare = null; } catch(e){}

    if (typeof window.renderBoard === 'function') window.renderBoard();
    const opp = isWhite ? 'black' : 'white';
    if (typeof window.isCheckmate === 'function' && window.isCheckmate(opp, window.board)) return;
    if (typeof window.announceCheck === 'function') window.announceCheck(opp);
    if (typeof window.switchTurn === 'function') window.switchTurn();
  };
})();