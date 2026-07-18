// IA_stockfish.actor_ready.js
// Patches to preserve UCI promotion letter and mark AI as actor when applying moves.
(function(){
  // Convert UCI -> move object preserving promotion letter
  window.convertUciToMove = function(uci){
    const fromCol = uci.charCodeAt(0) - 97;
    const fromRow = 8 - parseInt(uci[1], 10);
    const toCol   = uci.charCodeAt(2) - 97;
    const toRow   = 8 - parseInt(uci[3], 10);
    const promotion = uci.length >= 5 ? uci[4].toLowerCase() : null;
    const piece = window.board?.[fromRow]?.[fromCol];
    return { from:{row:fromRow,col:fromCol}, to:{row:toRow,col:toCol}, piece, promotion };
  };

  // Wrap applyMove to default actor:'ai' during black's turn (typical when AI plays black)
  const origApply = window.applyMove;
  window.applyMove = async function(move, opts = {}){
    if (!opts.actor && window.currentTurn === 'black') opts.actor = 'ai';
    if (typeof origApply === 'function') {
      return origApply(move, opts);
    }
    // fallback
    const p = move.piece || (window.board?.[move.from.row]?.[move.from.col]);
    window.board[move.to.row][move.to.col] = p;
    window.board[move.from.row][move.from.col] = undefined;
    if (typeof window.renderBoard === 'function') window.renderBoard();
    if (typeof window.switchTurn === 'function') window.switchTurn();
  };

  // Ensure makeComputerMove is await-safe
  if (typeof window.makeComputerMove === 'function'){
    const original = window.makeComputerMove;
    window.makeComputerMove = async function(){
      return await original.apply(this, arguments);
    };
  }
})();