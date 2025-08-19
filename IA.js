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


const openingBook = new Map();

// --- LINHA PRINCIPAL DA ABERTURA RUY LOPEZ (VARIANTE MORPHY) ---

// 1. Brancas: e4.  Histórico: "e2e4"
//    IA responde: e5
openingBook.set("e2e4", { from: { row: 1, col: 4 }, to: { row: 3, col: 4 } }); 

// 2. Brancas: Nf3. Histórico: "e2e4,e7e5,g1f3"
//    IA responde: Nc6
openingBook.set("e2e4,e7e5,g1f3", { from: { row: 0, col: 1 }, to: { row: 2, col: 2 } });

// 3. Brancas: Bb5. Histórico: "e2e4,e7e5,g1f3,b8c6,f1b5"
//    IA responde: a6
openingBook.set("e2e4,e7e5,g1f3,b8c6,f1b5", { from: { row: 1, col: 0 }, to: { row: 2, col: 0 } });

// 4. Brancas: Ba4. Histórico: "e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4"
//    IA responde: Nf6
openingBook.set("e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4", { from: { row: 0, col: 6 }, to: { row: 2, col: 5 } });

// 5. Brancas: O-O (Roque). Histórico: "...e1g1"
//    IA responde: Be7
openingBook.set("e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4,g8f6,e1g1", { from: { row: 0, col: 5 }, to: { row: 1, col: 4 } });

// 6. Brancas: Re1. Histórico: "...f1e1"
//    IA responde: b5
openingBook.set("e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4,g8f6,e1g1,f8e7,f1e1", { from: { row: 1, col: 1 }, to: { row: 3, col: 1 } });

// 7. Brancas: Bb3. Histórico: "...a4b3"
//    IA responde: O-O (Roque pequeno das pretas)
openingBook.set("e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4,g8f6,e1g1,f8e7,f1e1,b7b5,a4b3", { type: 'castle-short' });

// --- OUTRAS LINHAS DE ABERTURA ---
openingBook.set("d2d4", { from: { row: 1, col: 3 }, to: { row: 3, col: 3 } }); // 1. d4 -> Resposta: d5
// ... você pode adicionar mais linhas aqui ...
// Precisamos de uma forma de registrar o histórico de jogadas
let moveHistory = [];

// Tabela de Transposição para armazenar posições já calculadas
const transpositionTable = new Map();

// Zobrist Hashing: uma forma de dar um ID (hash) único para cada posição do tabuleiro.
// Não se preocupe com os detalhes, apenas saiba que isso cria uma "impressão digital" para cada posição.
const pieceKeys = {};
const turnKey = Math.floor(Math.random() * Number.MAX_SAFE_INTEGER);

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
function makeComputerMove() {
    // Limpa a memória da busca anterior antes de começar a nova
    transpositionTable.clear(); 

    if (gameOver || currentTurn !== 'black') return;
    
    ply++; // variável ply (meio lance) implementada para contagem de lances
    // Em IA.js, dentro da função makeComputerMove

    // ----- LÓGICA DO LIVRO DE ABERTURAS (VERSÃO ATUALIZADA) -----
    const historyKey = moveHistory.join(',');
    console.log("Procurando no livro de aberturas com a chave:", historyKey);

    if (openingBook.has(historyKey)) {
        const bookMove = openingBook.get(historyKey);
        console.log("Jogada encontrada no livro!", bookMove);

        // VERIFICA SE É UM ROQUE
        if (bookMove.type === 'castle-short') {
        const row = 0; // O roque das pretas é na linha 0
        
            // Move o rei de e8 para g8
            board[row][6] = board[row][4];
            board[row][4] = undefined;
        
            // Move a torre de h8 para f8
            board[row][5] = board[row][7];
            board[row][7] = undefined;

            // Atualiza as flags de estado do jogo
            blackKingMoved = true;
            blackHasCastled = true;
        
            // Registra o lance no histórico
            moveHistory.push("e8g8");

        } else { // SE FOR UMA JOGADA NORMAL
            const { from, to } = bookMove;
            const piece = board[from.row][from.col];

            board[to.row][to.col] = piece;
            board[from.row][from.col] = undefined;
        
            updateEnPassantTarget(piece, from.row, to.row, to.col);

            const moveString = `${String.fromCharCode(97 + from.col)}${8 - from.row}${String.fromCharCode(97 + to.col)}${8 - to.row}`;
            moveHistory.push(moveString);
        }
    
        // Finaliza o turno (comum para ambos os casos)
        renderBoard();
        currentTurn = 'white';
        updateGameMessage("Sua vez (Brancas)");
        announceCheck();
        return; // Sai da função, pois já jogou
    }
// ----- FIM DA LÓGICA DO LIVRO -----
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
        
        // Move a peça principal (rei, peão, etc.)
        board[to.row][to.col] = chosenMove.promotion ? chosenMove.promotion : piece;
        board[from.row][from.col] = undefined;

        // ***** CORREÇÃO PRINCIPAL ADICIONADA AQUI *****
        // Se a jogada foi um roque, precisamos mover a torre também.
        if (piece.toUpperCase() === 'K' && Math.abs(to.col - from.col) === 2) {
            blackHasCastled = true; // A flag que já tínhamos
            
            // Verifica se foi roque curto (rei move para a direita, coluna 6)
            if (to.col === 6) { 
                board[from.row][5] = board[from.row][7]; // Move a torre de h8 para f8
                board[from.row][7] = undefined;
            } else { // Senão, foi roque longo (rei move para a esquerda, coluna 2)
                board[from.row][3] = board[from.row][0]; // Move a torre de a8 para d8
                board[from.row][0] = undefined;
            }
        }
        // ***** FIM DA CORREÇÃO *****

        updateEnPassantTarget(piece, from.row, to.row, to.col);
        
        const moveString = `${String.fromCharCode(97 + from.col)}${8 - from.row}${String.fromCharCode(97 + to.col)}${8 - to.row}`;
        moveHistory.push(moveString);
        
        renderBoard();
        currentTurn = 'white';
        updateGameMessage("Sua vez (Brancas)");
        
        const opponentColor = currentTurn === 'white' ? 'black' : 'white';
        announceCheck(opponentColor);
        if (isCheckmate(opponentColor, board)) {
            return;
        }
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
                // FASE 1: Material e Posição (PST) - Continua igual
                totalScore += pieceValues[piece];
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
                    if (isWhite) totalScore += pst[row][col];
                    else totalScore -= pst[7 - row][col];
                }
            }
        }
    }
    return totalScore;
}



function findBestMoveMinimax(board, depth) {
    let bestScore = -Infinity;
    let bestMoves = [];
    let allMoves = generateAllLegalMoves('black', board);
    // A ordenação de lances continua sendo crucial para a performance do minimax no meio-jogo
    allMoves = orderMoves(allMoves, board);

    const gamePhase = getGamePhase(board);

    // --- CÉREBRO DE ABERTURA ---
    // Se estivermos na abertura, usamos uma lógica de objetivos prioritários.
    if (gamePhase === 'opening') {
        const openingScores = new Map();

        for (const move of allMoves) {
            let score = 0;
            const pieceType = move.piece.toLowerCase();
            
            // OBJETIVO 1: Mover peões centrais 'e' ou 'd'
            if (pieceType === 'p' && (move.from.col === 4 || move.from.col === 3)) {
                score += 150;
            }
            
            // OBJETIVO 2: Desenvolver cavalos para as casas naturais
            if (pieceType === 'n' && (move.to.col === 2 || move.to.col === 5) && (move.to.row === 2)) {
                score += 140;
            }

            // OBJETIVO 3: Desenvolver bispos
            if (pieceType === 'b' && move.from.row === 0) {
                score += 120;
            }
            
            // OBJETIVO 4: Fazer o roque
            if (pieceType === 'k' && Math.abs(move.to.col - move.from.col) === 2) {
                score += 180; // Roque é a prioridade máxima!
            }

            // PENALIDADES: Evitar lances ruins na abertura
            if (pieceType === 'q' && ply < 16) {
                score -= 100; // Penalidade forte por mover a rainha cedo
            }
            if (pieceType === 'r') {
                score -= 80; // Penalidade por mover torres cedo (exceto roque)
            }
            // Penaliza mover uma peça que já se moveu
            const pieceHasMovedBefore = moveHistory.some(m => m.startsWith(`${String.fromCharCode(97 + move.to.col)}${8 - move.to.row}`));
            if (ply < 16 && pieceHasMovedBefore && pieceType !== 'p') {
                score -= 100;
            }
            
            openingScores.set(move, score);
        }

        // Adiciona a pontuação tática do minimax, mas com peso muito reduzido
        for (const [move, openingScore] of openingScores.entries()) {
            const tempBoard = deepCopyBoard(board);
            tempBoard[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
            tempBoard[move.from.row][move.from.col] = undefined;
            
            // A pontuação tática agora é apenas um "desempate"
            const tacticalScore = minimax(tempBoard, depth - 1, -Infinity, Infinity, false) / 10;
            const finalScore = openingScore + tacticalScore;

            if (finalScore > bestScore) {
                bestScore = finalScore;
                bestMoves = [move];
            } else if (finalScore === bestScore) {
                bestMoves.push(move);
            }
        }
    } else {
        // --- CÉREBRO DE MEIO-JOGO E FINAL ---
        // Fora da abertura, voltamos a confiar 100% no cálculo tático do minimax.
        for (const move of allMoves) {
            const tempBoard = deepCopyBoard(board);
            tempBoard[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
            tempBoard[move.from.row][move.from.col] = undefined;
            let score = minimax(tempBoard, depth - 1, -Infinity, Infinity, false);

            if (score > bestScore) {
                bestScore = score;
                bestMoves = [move];
            } else if (score === bestScore) {
                bestMoves.push(move);
            }
        }
    }

    // Lógica final para escolher o movimento
    if (bestMoves.length > 0) {
        return bestMoves[Math.floor(Math.random() * bestMoves.length)];
    }
    return findRandomMove(allMoves);
}



function minimax(board, depth, alpha, beta, isMaximizingPlayer) {
    const hash = computeHash(board);
    const color = isMaximizingPlayer ? 'black' : 'white';
    let   allMoves = generateAllLegalMoves(color, board);
    allMoves = orderMoves(allMoves, board);

    // 1. VERIFICA NA TABELA ANTES DE CALCULAR
    if (transpositionTable.has(hash) && transpositionTable.get(hash).depth >= depth) {
        return transpositionTable.get(hash).score;
    }

    if (depth === 0) {
        return evaluateBoard(board);
    }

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
        transpositionTable.set(hash, { depth: depth, score: maxScore });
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
        transpositionTable.set(hash, { depth: depth, score: minScore });
        return minScore;
    }
}


// Variável para contar os lances (ply count)
let ply = 0;

function getGamePhase(board) {
    const pieceCount = board.flat().filter(p => p !== undefined).length;

    // Se a contagem de lances (ply) for baixa, estamos na abertura.
    if (ply < 20) {
        return 'opening';
    }
    // Se muitas peças foram capturadas, estamos no final.
    if (pieceCount < 12) {
        return 'endgame';
    }
    // Caso contrário, é meio-jogo.
    return 'middlegame';
}


function initZobrist() {
    const pieces = ['p', 'n', 'b', 'r', 'q', 'k', 'P', 'N', 'B', 'R', 'Q', 'K'];
    for (const piece of pieces) {
        pieceKeys[piece] = [];
        for (let i = 0; i < 64; i++) {
            pieceKeys[piece][i] = Math.floor(Math.random() * Number.MAX_SAFE_INTEGER);
        }
    }
}
initZobrist(); // Inicializa as chaves aleatórias

function computeHash(board) {
    let hash = 0;
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = board[row][col];
            if (piece) {
                hash ^= pieceKeys[piece][row * 8 + col];
            }
        }
    }
    // Inclui o turno no hash, pois a mesma posição pode ter pontuações diferentes dependendo de quem joga.
    if (currentTurn === 'white') {
        hash ^= turnKey;
    }
    return hash;
}