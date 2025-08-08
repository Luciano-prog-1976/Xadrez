// Em ia.js, no topo do arquivo

// NOTA: Estas tabelas são para as peças BRANCAS. Para as pretas, nós vamos inverter o índice da linha.
// Valores retirados de wikis de programação de xadrez e simplificados.

const pawnPST = [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5,  5, 10, 25, 25, 10,  5,  5],
    [0,  0,  0, 20, 20,  0,  0,  0],
    [5, -5,-10,  0,  0,-10, -5,  5],
    [5, 10, 10,-20,-20, 10, 10,  5],
    [0,  0,  0,  0,  0,  0,  0,  0]
];

const knightPST = [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,  0,  0,  0,  0,-20,-40],
    [-30,  0, 10, 15, 15, 10,  0,-30],
    [-30,  5, 15, 20, 20, 15,  5,-30],
    [-30,  0, 15, 20, 20, 15,  0,-30],
    [-30,  5, 10, 15, 15, 10,  5,-30],
    [-40,-20,  0,  5,  5,  0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50]
];

const bishopPST = [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5, 10, 10,  5,  0,-10],
    [-10,  5,  5, 10, 10,  5,  5,-10],
    [-10,  0, 10, 10, 10, 10,  0,-10],
    [-10, 10, 10, 10, 10, 10, 10,-10],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20]
];

const rookPST = [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [5, 10, 10, 10, 10, 10, 10,  5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [0,  0,  0,  5,  5,  0,  0,  0]
];

const queenPST = [
    [-20,-10,-10, -5, -5,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5,  5,  5,  5,  0,-10],
    [-5,  0,  5,  5,  5,  5,  0, -5],
    [0,  0,  5,  5,  5,  5,  0, -5],
    [-10,  5,  5,  5,  5,  5,  0,-10],
    [-10,  0,  5,  0,  0,  0,  0,-10],
    [-20,-10,-10, -5, -5,-10,-10,-20]
];

// O valor do rei muda drasticamente entre o início/meio do jogo e o final
const kingPST = [ // Abertura e Meio-jogo
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [20, 20,  0,  0,  0,  0, 20, 20],
    [20, 30, 10,  0,  0, 10, 30, 20]
];

/**
 * Cria uma cópia profunda e correta do tabuleiro, preservando 'undefined'.
 * @param {Array<Array<string>>} board - O tabuleiro a ser copiado.
 * @returns {Array<Array<string>>} Uma nova instância do tabuleiro.
 */
function deepCopyBoard(board) {
    const newBoard = [];
    for (let i = 0; i < 8; i++) {
        newBoard.push([...board[i]]); // Copia cada linha individualmente
    }
    return newBoard;
}

/**
 * Gera todos os movimentos legais para uma determinada cor.
 * @param {string} color - 'white' ou 'black'.
 * @param {Array<Array<string>>} currentBoard - O estado atual do tabuleiro.
 * @returns {Array<object>} Uma lista de objetos de movimento.
 */
function generateAllLegalMoves(color, currentBoard) {
    const legalMoves = [];
    const playerPieces = (color === 'white') ? 
        ['P', 'N', 'B', 'R', 'Q', 'K'] : 
        ['p', 'n', 'b', 'r', 'q', 'k'];

    for (let fromRow = 0; fromRow < 8; fromRow++) {
        for (let fromCol = 0; fromCol < 8; fromCol++) {
            const piece = currentBoard[fromRow][fromCol];

            if (piece && playerPieces.includes(piece)) {
                for (let toRow = 0; toRow < 8; toRow++) {
                    for (let toCol = 0; toCol < 8; toCol++) {
                        // isLegalMove já deve verificar se o movimento deixa o rei em xeque
                        if (isLegalMove(piece, fromRow, fromCol, toRow, toCol, currentBoard)) {
                            legalMoves.push({
                                piece: piece,
                                from: { row: fromRow, col: fromCol },
                                to: { row: toRow, col: toCol }
                            });
                        }
                    }
                }
            }
        }
    }
    return legalMoves;
}


// Dentro de ia.js

// Lógica do Nível 1: Encontra um movimento aleatório
function findRandomMove(allMoves) {
    return allMoves[Math.floor(Math.random() * allMoves.length)];
}

// Lógica do Nível 2: Encontra o movimento "guloso"
function findGreedyMove(allMoves, board) {
    let bestMove = null;
    let bestScore = -Infinity; // A IA (preta) quer maximizar o score

    for (const move of allMoves) {
        // Simula o movimento
        const tempBoard = deepCopyBoard(board);
        tempBoard[move.to.row][move.to.col] = move.piece;
        tempBoard[move.from.row][move.from.col] = undefined;

        const score = evaluateBoard(tempBoard); // Você já tem a função evaluateBoard

        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }
    }
    // Se nenhum movimento melhora o score, retorna um aleatório para não travar
    return bestMove || findRandomMove(allMoves);
}


// Em IA.js
function makeComputerMove() {
    if (gameOver || currentTurn !== 'black') return;

    const allMoves = generateAllLegalMoves('black', board);

    if (allMoves.length === 0) {
        console.log("Fim de jogo! A IA não tem movimentos.");
        return;
    }

    let chosenMove;
    let depth; // Declaramos 'depth' aqui fora

    // Roteador de Dificuldade
    switch (aiDifficulty) {
        case 1:
            console.log("IA Nível 1 (Aleatório) está jogando...");
            chosenMove = findRandomMove(allMoves);
            break;
        case 2:
            console.log("IA Nível 2 (Gulosa) está jogando...");
            chosenMove = findGreedyMove(allMoves, board);
            break;
        case 3:
            depth = 3; // Apenas atribuímos o valor
            console.log(`IA Nível 3 (Minimax, profundidade ${depth}) está jogando...`);
            chosenMove = findBestMoveMinimax(board, depth);
            break;
        case 4:
            depth = 4; // Apenas atribuímos o valor
            console.log(`IA Nível 4 (Alfa-Beta, profundidade ${depth}) está jogando...`);
            chosenMove = findBestMoveMinimax(board, depth);
            break;
        default:
            chosenMove = findRandomMove(allMoves);
    }

    console.log("IA escolheu o movimento:", chosenMove);

    // Executa o movimento escolhido (se não for nulo)
    if (chosenMove) {
        board[chosenMove.to.row][chosenMove.to.col] = chosenMove.piece;
        board[chosenMove.from.row][chosenMove.from.col] = undefined;

        // Finaliza o turno da IA
        renderBoard();
        currentTurn = 'white';
        updateGameMessage("Sua vez (Brancas)");
        announceCheck();
    } else {
        console.error("A IA não conseguiu escolher um movimento!");
    }
}


// Em ia.js, substitua sua função evaluateBoard por esta

const pieceValues = {
    'p': 100, 'n': 320, 'b': 330, 'r': 500, 'q': 900, 'k': 20000,
    'P': -100, 'N': -320, 'B': -330, 'R': -500, 'Q': -900, 'K': -20000
};

function evaluateBoard(board) {
    let totalScore = 0;
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = board[row][col];
            if (piece) {
                // 1. Adiciona o valor material da peça
                totalScore += pieceValues[piece];

                // 2. Adiciona o bônus posicional
                const isWhite = piece === piece.toUpperCase();
                const pieceType = piece.toLowerCase();
                
                let pst;
                switch (pieceType) {
                    case 'p': pst = pawnPST; break;
                    case 'n': pst = knightPST; break;
                    case 'b': pst = bishopPST; break;
                    case 'r': pst = rookPST; break;
                    case 'q': pst = queenPST; break;
                    case 'k': pst = kingPST; break;
                }

                if (pst) {
                    if (isWhite) {
                        // Para as brancas, usamos a tabela como está
                        totalScore += pst[row][col];
                    } else {
                        // Para as pretas, invertemos a linha para usar a mesma tabela
                        totalScore -= pst[7 - row][col];
                    }
                }
            }
        }
    }
    /* Trecho temporariamente desativado
    // ***** NOVO: CÁLCULO DE MOBILIDADE *****
    // Gera movimentos para ambos os jogadores para ver quem tem mais opções
    const whiteMoves = generateAllLegalMoves('white', board);
    const blackMoves = generateAllLegalMoves('black', board);

    // Multiplicamos por um valor pequeno. A IA (pretas) ganha pontos por ter mais movimentos.
    const mobilityScore = (blackMoves.length - whiteMoves.length) * 2; // Bônus de 0.02 peões por movimento extra
    totalScore += mobilityScore;
    // ***** FIM DO NOVO CÓDIGO *****  */
    return totalScore;
}


// Em ia.js

function findBestMoveMinimax(board, depth) {
    let bestMove = null;
    let bestScore = -Infinity;
    const allMoves = generateAllLegalMoves('black', board);

    for (const move of allMoves) {
        const tempBoard = deepCopyBoard(board);
        tempBoard[move.to.row][move.to.col] = move.piece;
        tempBoard[move.from.row][move.from.col] = undefined;

        // A chamada inicial usa -Infinity e +Infinity
        let score = minimax(tempBoard, depth - 1, -Infinity, Infinity, false);

        // ***** NOVO: BÔNUS POR DAR XEQUE *****
        // Após o movimento, verificamos se o rei branco está em xeque.
        const whiteKingPos = findKing('white', tempBoard);
        if (whiteKingPos && isKingUnderAttack(whiteKingPos.row, whiteKingPos.col, 'K', tempBoard)) {
            score += 25; // Adiciona um bônus de 0.25 peões por dar xeque
        }
        // ***** FIM DO NOVO CÓDIGO *****

        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }
    }
    return bestMove || findRandomMove(allMoves);
}


// Em IA.js
function minimax(board, depth, alpha, beta, isMaximizingPlayer) {
    const color = isMaximizingPlayer ? 'black' : 'white';
    const allMoves = generateAllLegalMoves(color, board);

    // CONDIÇÃO DE PARADA CORRIGIDA
    if (allMoves.length === 0) {
        const kingPos = findKing(color, board); // Usa o 'board' da simulação
        // A verificação de ataque também usa o 'board' da simulação
        if (kingPos && isKingUnderAttack(kingPos.row, kingPos.col, board[kingPos.row][kingPos.col], board)) {
            return isMaximizingPlayer ? -99999 : 99999;
        } else {
            return 0; // Empate
        }
    }

    if (depth === 0) {
        return evaluateBoard(board);
    }

    if (isMaximizingPlayer) {
        let maxScore = -Infinity;
        for (const move of allMoves) {
            const tempBoard = deepCopyBoard(board);
            tempBoard[move.to.row][move.to.col] = move.piece;
            tempBoard[move.from.row][move.from.col] = undefined;
            const score = minimax(tempBoard, depth - 1, alpha, beta, false);
            maxScore = Math.max(maxScore, score);
            alpha = Math.max(alpha, score);
            if (beta <= alpha) {
                break;
            }
        }
        return maxScore;
    } else {
        let minScore = Infinity;
        for (const move of allMoves) {
            const tempBoard = deepCopyBoard(board);
            tempBoard[move.to.row][move.to.col] = move.piece;
            tempBoard[move.from.row][move.from.col] = undefined;
            const score = minimax(tempBoard, depth - 1, alpha, beta, true);
            minScore = Math.min(minScore, score);
            beta = Math.min(beta, score);
            if (beta <= alpha) {
                break;
            }
        }
        return minScore;
    }
}