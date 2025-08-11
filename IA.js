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


// Um "Livro de Aberturas" simples. A chave é a sequência de lances, o valor é a resposta da IA.
const openingBook = new Map();
openingBook.set("e2e4", { from: { row: 1, col: 4 }, to: { row: 3, col: 4 } }); // 1. e4 -> Resposta: e5
openingBook.set("d2d4", { from: { row: 1, col: 5 }, to: { row: 3, col: 5 } }); // 1. d4 -> Resposta: d5
openingBook.set("g1f3", { from: { row: 1, col: 5 }, to: { row: 3, col: 5 } }); // 1. Nf3 -> Resposta: d5
openingBook.set("c2c4", { from: { row: 1, col: 4 }, to: { row: 3, col: 4 } }); // 1. c4 -> Resposta: e5

// Exemplo de uma segunda jogada
openingBook.set("e2e4,e7e5,g1f3", { from: { row: 0, col: 1 }, to: { row: 2, col: 2 } }); // Após e4, e5, Nf3 -> Resposta: Nc6


// Precisamos de uma forma de registrar o histórico de jogadas
let moveHistory = [];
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
 * Ordena os movimentos para otimizar a poda Alfa-Beta.
 * A heurística mais simples e eficaz é verificar capturas primeiro.
 * @param {Array<object>} moves - A lista de movimentos a ser ordenada.
 * @param {Array<Array<string>>} board - O tabuleiro para verificar se um lance é captura.
 * @returns {Array<object>} A lista de movimentos ordenada.
 */
function orderMoves(moves, board) {
    const scoredMoves = moves.map(move => {
        let score = 0;
        const targetPiece = board[move.to.row][move.to.col];

        // Se o movimento é uma captura, damos a ele uma pontuação alta
        if (targetPiece !== undefined) {
            // Técnica MVV-LVA (Most Valuable Victim - Least Valuable Attacker) simplificada
            // Damos mais pontos por capturar peças de maior valor.
            score = 10 * Math.abs(pieceValues[targetPiece]) - Math.abs(pieceValues[move.piece]);
        }
        return { move, score };
    });

    // Ordena os movimentos em ordem decrescente de pontuação
    scoredMoves.sort((a, b) => b.score - a.score);

    // Retorna apenas a lista de movimentos ordenada
    return scoredMoves.map(sm => sm.move);
}

/**
 * Avalia a segurança do rei, penalizando posições onde o rei está exposto.
 * @param {number} kingRow - Linha do rei.
 * @param {number} kingCol - Coluna do rei.
 * @param {string} kingColor - 'white' ou 'black'.
 * @param {Array<Array<string>>} board - O tabuleiro.
 * @returns {number} Uma pontuação de penalidade (sempre 0 ou negativa).
 */
function evaluateKingSafety(kingRow, kingCol, kingColor, board) {
    let penalty = 0;
    const enemyColor = kingColor === 'white' ? 'black' : 'white';

    // Heurística simples: Verifica as 8 casas ao redor do rei.
    // Reis expostos são um grande problema.
    const surroundingSquares = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1],           [0, 1],
        [1, -1], [1, 0], [1, 1]
    ];

    for (const move of surroundingSquares) {
        const row = kingRow + move[0];
        const col = kingCol + move[1];
        if (row >= 0 && row < 8 && col >= 0 && col < 8) {
            // Se uma casa ao redor do rei estiver sob ataque do inimigo,
            // aplicamos uma penalidade.
            const kingPiece = kingColor === 'white' ? 'K' : 'k';
            if (isKingUnderAttack(row, col, kingPiece, board)) {
                penalty -= 20; // Penalidade significativa por cada casa atacada perto do rei
            }
        }
    }

    return penalty;
}
// Em IA.js

// Em IA.js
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
                        const isPromotion = (piece === 'P' && fromRow === 1 && toRow === 0) ||
                                            (piece === 'p' && fromRow === 6 && toRow === 7);
                        
                        // Gera um movimento base
                        const move = {
                            piece: piece,
                            from: { row: fromRow, col: fromCol },
                            to: { row: toRow, col: toCol }
                        };
                        
                        // Se for uma promoção, vamos sugerir todas as peças possíveis
                        if (isPromotion) {
                            const promotions = color === 'white' ? ['Q', 'R', 'B', 'N'] : ['q', 'r', 'b', 'n'];
                            for (const promoPiece of promotions) {
                                // Cria uma cópia do movimento e adiciona a propriedade de promoção
                                const promoMove = { ...move, promotion: promoPiece };
                                if (isLegalMove(piece, fromRow, fromCol, toRow, toCol, currentBoard, promoMove)) {
                                    legalMoves.push(promoMove);
                                }
                            }
                        } else {
                            // Para movimentos normais, valida da forma padrão
                            if (isLegalMove(piece, fromRow, fromCol, toRow, toCol, currentBoard, move)) {
                                legalMoves.push(move);
                            }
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
// Em IA.js
function makeComputerMove() {
    if (gameOver || currentTurn !== 'black') return;

    // ----- LÓGICA DO LIVRO DE ABERTURAS -----
    const historyKey = moveHistory.join(',');
    console.log("Procurando no livro de aberturas com a chave:", historyKey);

    if (openingBook.has(historyKey)) {
        const bookMove = openingBook.get(historyKey);
        const { from, to } = bookMove;
        const piece = board[from.row][from.col];

        console.log("Jogada encontrada no livro!", bookMove);
        board[to.row][to.col] = piece;
        board[from.row][from.col] = undefined;
        
        // Atualiza o en passant após a jogada do livro
        updateEnPassantTarget(piece, from.row, to.row, to.col);

        const moveString = `${String.fromCharCode(97 + from.col)}${8 - from.row}${String.fromCharCode(97 + to.col)}${8 - to.row}`;
        moveHistory.push(moveString);
        
        renderBoard();
        currentTurn = 'white';
        updateGameMessage("Sua vez (Brancas)");
        announceCheck();
        return; // Sai da função, pois já jogou
    }
    // ----- FIM DA LÓGICA DO LIVRO -----
    
    // Se não estiver no livro, a IA "pensa"
    const allMoves = generateAllLegalMoves('black', board);

    if (allMoves.length === 0) {
        console.log("Fim de jogo! A IA não tem movimentos.");
        return;
    }

    let chosenMove;
    let depth; 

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
            depth = 3;
            console.log(`IA Nível 3 (Minimax, profundidade ${depth}) está jogando...`);
            chosenMove = findBestMoveMinimax(board, depth);
            break;
        case 4:
            depth = 4;
            console.log(`IA Nível 4 (Alfa-Beta, profundidade ${depth}) está jogando...`);
            chosenMove = findBestMoveMinimax(board, depth);
            break;
        default:
            chosenMove = findRandomMove(allMoves);
    }

    console.log("IA escolheu o movimento:", chosenMove);

    if (chosenMove) {
        const { piece, from, to } = chosenMove;
        
        if (chosenMove.promotion) {
            board[to.row][to.col] = chosenMove.promotion;
        } else {
            board[to.row][to.col] = piece;
        }
        board[from.row][from.col] = undefined;
        
        // ***** LINHA FALTANDO ADICIONADA AQUI *****
        // Atualiza a variável enPassantTarget após o movimento da IA
        updateEnPassantTarget(piece, from.row, to.row, to.col);
        // ***** FIM DA CORREÇÃO *****
        
        const moveString = `${String.fromCharCode(97 + from.col)}${8 - from.row}${String.fromCharCode(97 + to.col)}${8 - to.row}`;
        moveHistory.push(moveString);
        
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
                // 1. Valor material (como antes)
                totalScore += pieceValues[piece];

                // 2. Bônus posicional das PSTs (como antes)
                const isWhite = piece === piece.toUpperCase();
                const pieceType = piece.toLowerCase();
                let pst;
                
              
                switch (pieceType) {
                    case 'p': pst = pawnPST;
                    // ***** NOVO: BÔNUS PARA PEÕES PASSADOS *****
                    // Um peão passado é aquele que não tem peões inimigos à sua frente
                    // na mesma coluna ou em colunas adjacentes.
                    let isPassed = true;
                    const opponentPawn = isWhite ? 'p' : 'P';

                    for (let i = row - (isWhite ? 1 : -1); isWhite ? i >= 0 : i < 8; isWhite ? i-- : i++) {
                        if (board[i][col] === opponentPawn) { isPassed = false; break; }
                        if (col > 0 && board[i][col - 1] === opponentPawn) { isPassed = false; break; }
                        if (col < 7 && board[i][col + 1] === opponentPawn) { isPassed = false; break; }
                    }
                    if (isPassed) {
                        const rank = isWhite ? 7 - row : row;
                    // O bônus aumenta exponencialmente à medida que o peão avança
                        const bonus = rank * rank * 5;
                        if (isWhite) totalScore += bonus;
                        else totalScore -= bonus;
                    }
                    // ***** FIM DO NOVO CÓDIGO *****
                    break;
                    case 'n': pst = knightPST; break;
                    case 'b': pst = bishopPST; break;
                    case 'r': pst = rookPST; break;
                    case 'q': pst = queenPST; break;
                    case 'k': pst = kingPST; break;
                }

                if (pst) {
                    if (isWhite) {
                        totalScore += pst[row][col];
                    } else {
                        totalScore -= pst[7 - row][col];
                    }
                }

                // 3. NOVAS HEURÍSTICAS ESTRATÉGICAS

                // Bônus para torres em colunas abertas/semi-abertas
                if (pieceType === 'r') {
                    let friendlyPawns = 0;
                    let enemyPawns = 0;
                    for (let i = 0; i < 8; i++) {
                        const p = board[i][col];
                        if (p && p.toLowerCase() === 'p') {
                            if (p === piece.toUpperCase()) friendlyPawns++;
                            else enemyPawns++;
                        }
                    }
                    if (friendlyPawns === 0) {
                        totalScore += (isWhite ? 10 : -10); // Bônus para coluna semi-aberta
                    }
                    if (enemyPawns === 0) {
                        totalScore += (isWhite ? 15 : -15); // Bônus extra para coluna aberta
                    }
                }
            }
        }
    }

    // Penalidade por não desenvolver peças (após o lance 8)
    if (moveHistory.length > 8) {
        if (board[7][1] === 'N') totalScore += 15; // Cavalo branco em b1 não moveu
        if (board[7][6] === 'N') totalScore += 15; // Cavalo branco em g1 não moveu
        if (board[7][2] === 'B') totalScore += 15; // Bispo branco em c1 não moveu
        if (board[7][5] === 'B') totalScore += 15; // Bispo branco em f1 não moveu
        
        if (board[0][1] === 'n') totalScore -= 15; // Cavalo preto em b8 não moveu
        if (board[0][6] === 'n') totalScore -= 15; // Cavalo preto em g8 não moveu
        if (board[0][2] === 'b') totalScore -= 15; // Bispo preto em c8 não moveu
        if (board[0][5] === 'b') totalScore -= 15; // Bispo preto em f8 não moveu
    }

    // Penalidade por rei exposto
    const whiteKingPos = findKing('white', board);
    const blackKingPos = findKing('black', board);
    if (whiteKingPos) {
        totalScore += evaluateKingSafety(whiteKingPos.row, whiteKingPos.col, 'white', board);
    }
    if (blackKingPos) {
        totalScore += evaluateKingSafety(blackKingPos.row, blackKingPos.col, 'black', board);
    }
    
    return totalScore;
}


// Em IA.js
function findBestMoveMinimax(board, depth) {
    let bestMove = null;
    let bestScore = -Infinity;
    let allMoves = generateAllLegalMoves('black', board);
    
    // Ordena os movimentos no nível raiz também!
    allMoves = orderMoves(allMoves, board);

    for (const move of allMoves) {
        const tempBoard = deepCopyBoard(board);
        tempBoard[move.to.row][move.to.col] = move.piece;
        tempBoard[move.from.row][move.from.col] = undefined;

        let score = minimax(tempBoard, depth - 1, -Infinity, Infinity, false);

        // BÔNUS POR DAR XEQUE
        const whiteKingPos = findKing('white', tempBoard);
        if (whiteKingPos && isKingUnderAttack(whiteKingPos.row, whiteKingPos.col, 'K', tempBoard)) {
            score += 25;
        }

        // ***** NOVO: PENALIDADE REFINADA PARA RAINHA PRECOCE *****
        // Se a peça movida é a rainha e estamos nos primeiros 8 lances do jogo,
        // aplica uma pequena penalidade para desencorajar isso.
        if (move.piece === 'q' && moveHistory.length < 16) { // 16 ply = 8 lances completos
            score -= 30; // Penalidade de 0.3 peões
        }
        // ***** FIM DA PENALIDADE REFINADA *****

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
    let   allMoves = generateAllLegalMoves(color, board);

     // ***** MELHORIA PRINCIPAL: ORDENAÇÃO DE MOVIMENTOS *****
    allMoves = orderMoves(allMoves, board);
    // ***** FIM DA MELHORIA *****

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