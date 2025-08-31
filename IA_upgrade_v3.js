
/*
 IA_upgrade_v3.js
 Versão: IA_upgrade_v3
 Objetivo: Substituto compatível com IA_upgrade_v2.js que adiciona:
  - Quiescence que considera checks e promoções
  - Penalidade para peças desprotegidas (hanging pieces)
  - Melhor ordenação de lances: prioriza checks, penaliza lances que penduram peças
  - Fallback de segurança para evitar pendurar a rainha
  - Mate-distance propagation (preferir mate rápido)
  - Heurística de final simples para Q/R + K vs K
  - Hooks defensivos: funções defensivas que tentam usar helpers existentes do projeto se disponíveis

 Nota: Este arquivo tenta se integrar ao teu projeto reutilizando funções que já possam existir
 (generateAllLegalMoves, deepCopyBoard, isKingUnderAttack, findKing, isCaptureMove, pieceValues, etc.).
 Se alguma dessas funções não existir no teu ambiente, o arquivo fornece implementações *fallback*
 simples (apenas para evitar erros) — recomenda-se usar as funções originais do teu projeto.
*/

(function(global) {
    // Exported API: makeComputerMove(depth, color)
    const IA = {};

    // -------------------------
    // Utilitários/compatibilidade
    // -------------------------
    // Tenta usar funções do projeto se existirem, caso contrário fornece versões defensivas.

    const _has = (name) => typeof global[name] === 'function';

    const deepCopyBoard = _has('deepCopyBoard') ? global.deepCopyBoard : function(board){
        return board.map(row => row.map(cell => {
            if (!cell) return undefined;
            return cell;
        }));
    };

    const generateAllLegalMoves = _has('generateAllLegalMoves') ? global.generateAllLegalMoves : function(color, board){
        console.warn("generateAllLegalMoves não encontrada — usar implementação do projeto para IA funcional.");
        return [];
    };

    const isKingUnderAttack = _has('isKingUnderAttack') ? global.isKingUnderAttack : function(row, col, kingPiece, board){
        return false;
    };

    const findKing = _has('findKing') ? global.findKing : function(color, board){
        for (let r=0;r<8;r++) for (let c=0;c<8;c++){
            const p = board[r][c];
            if (!p) continue;
            if (color === 'black' && p.toLowerCase() === 'k') return {row:r, col:c};
            if (color === 'white' && p.toUpperCase() === 'K') return {row:r, col:c};
        }
        return null;
    };

    const isCaptureMove = _has('isCaptureMove') ? global.isCaptureMove : function(move, board){
        return !!board[move.to.row][move.to.col];
    };

    const pieceValues = (typeof global.pieceValues !== 'undefined') ? global.pieceValues : {
        'p': 100, 'n': 320, 'b': 330, 'r': 500, 'q': 900, 'k': 20000,
        'P': 100, 'N': 320, 'B': 330, 'R': 500, 'Q': 900, 'K': 20000
    };

    const killerMoves = (typeof global.killerMoves !== 'undefined') ? global.killerMoves : Array(64).fill(null).map(()=>[null,null]);

    function areMovesEqual(a,b){
        if(!a||!b) return false;
        return a.from && b.from && a.to && b.to &&
            a.from.row===b.from.row && a.from.col===b.from.col &&
            a.to.row===b.to.row && a.to.col===b.to.col &&
            a.piece===b.piece;
    }

    const generateAttackMap = (typeof global.generateAttackMap === 'function')
        ? global.generateAttackMap
        : function(board, color){
            const map = new Map();
            const moves = generateAllLegalMoves(color, board);
            for(const m of moves){
                const key = `${m.to.row},${m.to.col}`;
                map.set(key, (map.get(key) || 0) + 1);
            }
            return map;
        };

    function doesMoveGiveCheck(move, board, color){
        const temp = deepCopyBoard(board);
        temp[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
        temp[move.from.row][move.from.col] = undefined;
        const opponent = (color === 'black') ? 'white' : 'black';
        const kingPos = findKing(opponent, temp);
        if (!kingPos) return false;
        return isKingUnderAttack(kingPos.row, kingPos.col, temp[kingPos.row][kingPos.col], temp);
    }

    function isMoveHanging(move, board, color){
        const temp = deepCopyBoard(board);
        temp[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
        temp[move.from.row][move.from.col] = undefined;
        const opponent = (color === 'black') ? 'white' : 'black';
        const oppMap = generateAttackMap(temp, opponent);
        const defMap = generateAttackMap(temp, color);
        const key = `${move.to.row},${move.to.col}`;
        const attackers = oppMap.get(key) || 0;
        const defenders = defMap.get(key) || 0;
        return attackers > defenders;
    }

    function orderMoves(moves, board, depth){
        depth = depth || 0;
        const scoredMoves = moves.map(move => {
            let score = 0;
            const targetPiece = board[move.to.row][move.to.col];

            if (targetPiece !== undefined && targetPiece !== null) {
                const valT = pieceValues[targetPiece] || 0;
                const valA = pieceValues[move.piece] || 0;
                score = 1000 + (valT - valA);
            } else {
                if (killerMoves[depth] && killerMoves[depth][0] && areMovesEqual(move, killerMoves[depth][0])) score = 300;
                else if (killerMoves[depth] && killerMoves[depth][1] && areMovesEqual(move, killerMoves[depth][1])) score = 250;
            }

            const color = (move.piece === move.piece.toLowerCase()) ? 'black' : 'white';

            try {
                if (doesMoveGiveCheck(move, board, color)) score += 800;
            } catch(e){}

            try {
                if (move.piece && move.piece.toLowerCase() === 'q' && isMoveHanging(move, board, color)) {
                    score -= 2000;
                } else if (isMoveHanging(move, board, color)) {
                    score -= 600;
                }
            } catch(e){}

            return {move, score};
        });

        scoredMoves.sort((a,b)=>b.score - a.score);
        return scoredMoves.map(s=>s.move);
    }

    function evaluateBoard(board){
        if (typeof global.evaluateBoard === 'function') return global.evaluateBoard(board);

        let total = 0;
        for (let r=0;r<8;r++){
            for (let c=0;c<8;c++){
                const p = board[r][c];
                if (!p) continue;
                const val = pieceValues[p] || 0;
                if (p === p.toLowerCase()) total += val; else total -= val;
            }
        }
        return total;
    }

    function quiescence(board, alpha, beta, isMaximizingPlayer){
        let standPat = combinedEvaluate(board);

        if (isMaximizingPlayer) {
            if (standPat >= beta) return beta;
            if (standPat > alpha) alpha = standPat;
        } else {
            if (standPat <= alpha) return alpha;
            if (standPat < beta) beta = standPat;
        }

        const color = isMaximizingPlayer ? 'black' : 'white';
        let noisyMoves = generateAllLegalMoves(color, board).filter(m =>
            isCaptureMove(m, board) || m.promotion || doesMoveGiveCheck(m, board, color)
        );
        noisyMoves = orderMoves(noisyMoves, board, 0);

        for (const move of noisyMoves) {
            const temp = deepCopyBoard(board);
            temp[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
            temp[move.from.row][move.from.col] = undefined;
            const score = quiescence(temp, alpha, beta, !isMaximizingPlayer);
            if (isMaximizingPlayer) {
                if (score > alpha) alpha = score;
                if (alpha >= beta) return beta;
            } else {
                if (score < beta) beta = score;
                if (alpha >= beta) return alpha;
            }
        }
        return isMaximizingPlayer ? alpha : beta;
    }

    function minimax(board, depth, alpha, beta, isMaximizingPlayer, ply){
        ply = ply || 0;

        const color = isMaximizingPlayer ? 'black' : 'white';
        const kingPos = findKing(color, board);
        if (kingPos) {
            if (isKingUnderAttack(kingPos.row, kingPos.col, board[kingPos.row][kingPos.col], board)) {
                const MATE_SCORE = 100000;
                return isMaximizingPlayer ? -MATE_SCORE + ply : MATE_SCORE - ply;
            }
        }

        if (depth === 0) {
            return quiescence(board, alpha, beta, isMaximizingPlayer);
        }

        const moves = generateAllLegalMoves(color, board);
        if (!moves || moves.length === 0) {
            return combinedEvaluate(board);
        }

        const ordered = orderMoves(moves, board, ply);

        if (isMaximizingPlayer) {
            let value = -Infinity;
            for (let i=0;i<ordered.length;i++){
                const m = ordered[i];
                const temp = deepCopyBoard(board);
                temp[m.to.row][m.to.col] = m.promotion ? m.promotion : m.piece;
                temp[m.from.row][m.from.col] = undefined;
                const child = minimax(temp, depth-1, alpha, beta, false, ply+1);
                if (child > value) value = child;
                if (value > alpha) alpha = value;
                if (alpha >= beta){
                    if(!killerMoves[ply]) killerMoves[ply] = [null,null];
                    killerMoves[ply][1] = killerMoves[ply][0];
                    killerMoves[ply][0] = m;
                    break;
                }
            }
            return value;
        } else {
            let value = Infinity;
            for (let i=0;i<ordered.length;i++){
                const m = ordered[i];
                const temp = deepCopyBoard(board);
                temp[m.to.row][m.to.col] = m.promotion ? m.promotion : m.piece;
                temp[m.from.row][m.from.col] = undefined;
                const child = minimax(temp, depth-1, alpha, beta, true, ply+1);
                if (child < value) value = child;
                if (value < beta) beta = value;
                if (alpha >= beta){
                    if(!killerMoves[ply]) killerMoves[ply] = [null,null];
                    killerMoves[ply][1] = killerMoves[ply][0];
                    killerMoves[ply][0] = m;
                    break;
                }
            }
            return value;
        }
    }

    function endgameHeuristic(board){
        let totalScore = 0;
        const blackPieces = [];
        const whitePieces = [];
        for (let r=0;r<8;r++){
            for (let c=0;c<8;c++){
                const p = board[r][c];
                if (!p) continue;
                if (p === p.toLowerCase()) blackPieces.push({p,r,c});
                else whitePieces.push({p,r,c});
            }
        }

        const blackHasMajor = blackPieces.some(x => x.p.toLowerCase() === 'r' || x.p.toLowerCase() === 'q');
        const onlyWhiteKing = whitePieces.every(x => x.p.toLowerCase() === 'k');

        if (blackHasMajor && onlyWhiteKing) {
            const blackKing = findKing('black', board);
            const whiteKing = findKing('white', board);
            if (blackKing && whiteKing) {
                const kingDist = Math.abs(blackKing.row - whiteKing.row) + Math.abs(blackKing.col - whiteKing.col);
                totalScore += Math.max(0, 100 - kingDist * 10);
                for (const bp of blackPieces) {
                    if (bp.p.toLowerCase() === 'r' || bp.p.toLowerCase() === 'q') {
                        if (bp.r === whiteKing.row || bp.c === whiteKing.col) {
                            totalScore += (bp.p.toLowerCase() === 'r') ? 150 : 220;
                        }
                    }
                }
            }
        }
        return totalScore;
    }

    function hangingPenalty(board){
        const whiteMap = generateAttackMap(board, 'white');
        const blackMap = generateAttackMap(board, 'black');
        let penalty = 0;
        for (let r=0;r<8;r++){
            for (let c=0;c<8;c++){
                const piece = board[r][c];
                if (!piece) continue;
                const isWhite = (piece === piece.toUpperCase());
                const key = `${r},${c}`;
                const attackers = isWhite ? (blackMap.get(key) || 0) : (whiteMap.get(key) || 0);
                const defenders = isWhite ? (whiteMap.get(key) || 0) : (blackMap.get(key) || 0);
                if (attackers > defenders) {
                    const pieceVal = Math.abs(pieceValues[piece] || 0);
                    const pen = Math.max(40, Math.floor(pieceVal * (attackers - defenders) * 0.45));
                    const extra = (piece.toLowerCase() === 'q') ? 200 : 0;
                    penalty += (isWhite ? (pen + extra) : -(pen + extra));
                }
            }
        }
        return penalty;
    }

    function combinedEvaluate(board){
        let base = (typeof global.evaluateBoard === 'function') ? global.evaluateBoard(board) : evaluateBoard(board);
        const eg = endgameHeuristic(board);
        const hp = hangingPenalty(board);
        return base + eg + hp;
    }

    IA.makeComputerMove = function(options){
        options = options || {};
        const maxDepth = options.depth || options.searchDepth || 3;
        const color = options.color || (global.currentTurn || 'black');
        const rootBoard = options.board || (global.currentBoard ? deepCopyBoard(global.currentBoard) : null);

        if (!rootBoard) {
            console.error("IA: nenhum tabuleiro encontrado (currentBoard).");
            return null;
        }

        let bestMove = null;
        let bestScore = -Infinity;
        const moves = generateAllLegalMoves(color, rootBoard);
        if (!moves || moves.length === 0) return null;
        let orderedRoot = orderMoves(moves, rootBoard, 0);

        for (let depth = 1; depth <= maxDepth; depth++){
            let localBest = null;
            let localBestScore = -Infinity;
            for (let i=0;i<orderedRoot.length;i++){
                const move = orderedRoot[i];
                const temp = deepCopyBoard(rootBoard);
                temp[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
                temp[move.from.row][move.from.col] = undefined;
                const score = (color === 'black')
                    ? minimax(temp, depth-1, -Infinity, Infinity, false, 1)
                    : minimax(temp, depth-1, -Infinity, Infinity, true, 1);

                if (score > localBestScore) {
                    localBestScore = score;
                    localBest = move;
                }
            }
            if (localBest) {
                bestMove = localBest;
                bestScore = localBestScore;
            }
            orderedRoot = orderMoves(moves, rootBoard, depth);
        }

        let chosenMove = bestMove;

        try {
            if (chosenMove && isMoveHanging(chosenMove, rootBoard, color)) {
                const allMoves = orderMoves(generateAllLegalMoves(color, rootBoard), rootBoard, 0);
                for (const alt of allMoves) {
                    if (!isMoveHanging(alt, rootBoard, color)) {
                        console.log("IA_upgrade_v3: chosenMove penduraria peça; trocando por alternativa mais segura", alt, "em vez de", chosenMove);
                        chosenMove = alt;
                        break;
                    }
                }
            }
        } catch(e){}

        if (chosenMove && global.applyMove && typeof global.applyMove === 'function') {
            global.applyMove(chosenMove);
        } else if (chosenMove && global.currentBoard) {
            try {
                global.currentBoard[chosenMove.to.row][chosenMove.to.col] = chosenMove.promotion ? chosenMove.promotion : chosenMove.piece;
                global.currentBoard[chosenMove.from.row][chosenMove.from.col] = undefined;
            } catch(e){
                console.error("IA_upgrade_v3: falha ao aplicar chosenMove no currentBoard", e);
            }
        }

        console.log("IA_upgrade_v3: move escolhido", chosenMove, "score aproximado", bestScore);
        return chosenMove;
    };

    global.IA_upgrade_v3 = IA;
    // ==============================
// Atalho de compatibilidade
// ==============================
// Mantém o nome makeComputerMove no escopo global,
// para não precisar alterar main.js
if (typeof global.makeComputerMove === "undefined") {
    global.makeComputerMove = function(options) {
        return IA_upgrade_v3.makeComputerMove(options);
    };
}
function generateAllLegalMoves(color, currentBoard) {
    const legalMoves = [];
    const playerPieces = (color === 'white') ? ['P', 'N', 'B', 'R', 'Q', 'K'] : ['p', 'n', 'b', 'r', 'q', 'k'];

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = currentBoard[r][c];
            if (piece && playerPieces.includes(piece)) {
                // Em vez de um loop 8x8 aqui, vamos gerar movimentos específicos
                const movesForPiece = getMovesForPiece(piece, r, c, currentBoard);
                legalMoves.push(...movesForPiece);
            }
        }
    }
    return legalMoves;
}

})(typeof window !== 'undefined' ? window : globalThis);
