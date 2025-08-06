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
                        if (isLegalMove(piece, fromRow, fromCol, toRow, toCol)) {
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
        case 4:
            console.log("IA Nível 4 (Avançado) ainda não implementado.");
            chosenMove = findRandomMove(allMoves); // Por enquanto, joga aleatório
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


const pieceValues = {
    'p': 10, 'n': 30, 'b': 30, 'r': 50, 'q': 90, 'k': 900,
    'P': -10, 'N': -30, 'B': -30, 'R': -50, 'Q': -90, 'K': -900
};

function evaluateBoard(board) {
    let totalScore = 0;
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = board[row][col];
            if (piece) {
                totalScore += pieceValues[piece];
            }
        }
    }
    return totalScore;
}


function findBestMoveMinimax(board, depth) {
    let bestMove = null;
    let bestScore = -Infinity; // A IA (preta, maximizadora) quer o maior score possível

    const allMoves = generateAllLegalMoves('black', board);

    for (const move of allMoves) {
        // Simula o movimento
        const tempBoard = JSON.parse(JSON.stringify(board));
        tempBoard[move.to.row][move.to.col] = move.piece;
        tempBoard[move.from.row][move.from.col] = undefined;

        // Chama o Minimax para avaliar a posição APÓS este movimento.
        // Como a IA jogou, o próximo a jogar é o humano (minimizador).
        const score = minimax(tempBoard, depth - 1, false);

        // Se a pontuação deste ramo for melhor que a melhor encontrada, atualize.
        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }
    }

    return bestMove || findRandomMove(allMoves); // Se algo der errado, joga aleatório
}



function minimax(board, depth, isMaximizingPlayer) {
    // --- CONDIÇÃO DE PARADA ---
    // Se atingimos a profundidade máxima ou o jogo acabou, paramos de "pensar"
    // e retornamos a pontuação do tabuleiro como ele está.
    if (depth === 0) {
        return evaluateBoard(board);
    }

    // --- TURNO DA IA (Maximizador) ---
    // A IA quer encontrar o movimento que leva à maior pontuação.
    if (isMaximizingPlayer) {
        let maxScore = -Infinity;
        const allMoves = generateAllLegalMoves('black', board);

        // Se não houver movimentos, o jogo acabou.
        if (allMoves.length === 0) return evaluateBoard(board);

        for (const move of allMoves) {
            const tempBoard = JSON.parse(JSON.stringify(board));
            tempBoard[move.to.row][move.to.col] = move.piece;
            tempBoard[move.from.row][move.from.col] = undefined;

            // Chama a si mesma para o próximo nível, diminuindo a profundidade
            // e trocando o jogador (agora é o minimizador).
            const score = minimax(tempBoard, depth - 1, false);
            maxScore = Math.max(maxScore, score);
        }
        return maxScore;
    }
    // --- TURNO DO HUMANO (Minimizador) ---
    // O humano quer encontrar o movimento que leva à menor pontuação para a IA.
    else {
        let minScore = Infinity;
        const allMoves = generateAllLegalMoves('white', board);

        // Se não houver movimentos, o jogo acabou.
        if (allMoves.length === 0) return evaluateBoard(board);

        for (const move of allMoves) {
            const tempBoard = JSON.parse(JSON.stringify(board));
            tempBoard[move.to.row][move.to.col] = move.piece;
            tempBoard[move.from.row][move.from.col] = undefined; // Corrigido: from.col

            // Chama a si mesma para o próximo nível, diminuindo a profundidade
            // e trocando o jogador (agora é o maximizador).
            const score = minimax(tempBoard, depth - 1, true);
            minScore = Math.min(minScore, score);
        }
        return minScore;
    }
}