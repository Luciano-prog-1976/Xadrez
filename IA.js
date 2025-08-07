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
        const tempBoard = JSON.parse(JSON.stringify(board));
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


// A função principal da IA agora é um ROTEADOR
function makeComputerMove() {
    if (gameOver || currentTurn !== 'black') return;

    const allMoves = generateAllLegalMoves('black', board);

    if (allMoves.length === 0) {
        console.log("Fim de jogo! A IA não tem movimentos.");
        return;
    }

    let chosenMove;
    const depth = 2; // Profundidade "pensada". Aumentar deixa a IA mais forte, mas lenta. Comece com 2.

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
            console.log(`IA Nível 3 (Minimax, profundidade ${depth}) está jogando...`);
            chosenMove = findBestMoveMinimax(board, depth);
            break;
        case 4: // Minimax com Poda Alfa-Beta
            const depth = 3; // Tente com 4! Agora deve ser rápido.
            console.log(`IA Nível 4 (Alfa-Beta, profundidade ${depth}) está jogando...`);
            chosenMove = findBestMoveMinimax(board, depth); // A mesma função, pois a mágica está no minimax que ela chama
            break;
        default:
            chosenMove = findRandomMove(allMoves);
    }

    console.log("IA escolheu o movimento:", chosenMove);

    // Executa o movimento escolhido
    board[chosenMove.to.row][chosenMove.to.col] = chosenMove.piece;
    board[chosenMove.from.row][chosenMove.from.col] = undefined;

    // Finaliza o turno da IA (renderiza, passa o turno, etc.)
    renderBoard();
    currentTurn = 'white';
    updateGameMessage("Sua vez (Brancas)");
    announceCheck();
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
    return totalScore;
}


// Em ia.js

function findBestMoveMinimax(board, depth) {
    let bestMove = null;
    let bestScore = -Infinity;
    const allMoves = generateAllLegalMoves('black', board);

    for (const move of allMoves) {
        const tempBoard = JSON.parse(JSON.stringify(board));
        tempBoard[move.to.row][move.to.col] = move.piece;
        tempBoard[move.from.row][move.from.col] = undefined;

        // A chamada inicial usa -Infinity e +Infinity
        const score = minimax(tempBoard, depth - 1, -Infinity, Infinity, false);

        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }
    }
    return bestMove || findRandomMove(allMoves);
}


function minimax(board, depth, alpha, beta, isMaximizingPlayer) {
    if (depth === 0) {
        return evaluateBoard(board);
    }

    if (isMaximizingPlayer) { // Turno da IA (Pretas)
        let maxScore = -Infinity;
        const allMoves = generateAllLegalMoves('black', board);
        if (allMoves.length === 0) return evaluateBoard(board);

        for (const move of allMoves) {
            const tempBoard = JSON.parse(JSON.stringify(board));
            tempBoard[move.to.row][move.to.col] = move.piece;
            tempBoard[move.from.row][move.from.col] = undefined;

            const score = minimax(tempBoard, depth - 1, alpha, beta, false);
            maxScore = Math.max(maxScore, score);

            // Poda Alfa
            alpha = Math.max(alpha, score);
            if (beta <= alpha) {
                break; // Poda!
            }
        }
        return maxScore;
    } else { // Turno do Humano (Brancas)
        let minScore = Infinity;
        const allMoves = generateAllLegalMoves('white', board);
        if (allMoves.length === 0) return evaluateBoard(board);

        for (const move of allMoves) {
            const tempBoard = JSON.parse(JSON.stringify(board));
            tempBoard[move.to.row][move.to.col] = move.piece;
            tempBoard[move.from.row][move.from.col] = undefined;

            const score = minimax(tempBoard, depth - 1, alpha, beta, true);
            minScore = Math.min(minScore, score);

            // Poda Beta
            beta = Math.min(beta, score);
            if (beta <= alpha) {
                break; // Poda!
            }
        }
        return minScore;
    }
}