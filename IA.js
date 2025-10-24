// Em ia.js, no topo do arquivo

// NOTA: Estas tabelas sAo para as peAas BRANCAS. Para as pretas, nAs vamos inverter o Andice da linha.
// Valores retirados de wikis de programaAAo de xadrez e simplificados.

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

// O valor do rei muda drasticamente entre o inAcio/meio do jogo e o final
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



// [profundidade][Andice] -> armazena atA 2 "killer moves" por profundidade
const killerMoves = Array(10).fill(null).map(() => [null, null]);

const openingBook = new Map();

// --- LINHA PRINCIPAL DA ABERTURA RUY LOPEZ (VARIANTE MORPHY) ---

// 1. Brancas: e4.  HistArico: "e2e4"
//    IA responde: e5
openingBook.set("e2e4", { from: { row: 1, col: 4 }, to: { row: 3, col: 4 } }); 

// 2. Brancas: Nf3. HistArico: "e2e4,e7e5,g1f3"
//    IA responde: Nc6
openingBook.set("e2e4,e7e5,g1f3", { from: { row: 0, col: 1 }, to: { row: 2, col: 2 } });

// 3. Brancas: Bb5. HistArico: "e2e4,e7e5,g1f3,b8c6,f1b5"
//    IA responde: a6
openingBook.set("e2e4,e7e5,g1f3,b8c6,f1b5", { from: { row: 1, col: 0 }, to: { row: 2, col: 0 } });

// 4. Brancas: Ba4. HistArico: "e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4"
//    IA responde: Nf6
openingBook.set("e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4", { from: { row: 0, col: 6 }, to: { row: 2, col: 5 } });

// 5. Brancas: O-O (Roque). HistArico: "...e1g1"
//    IA responde: Be7
openingBook.set("e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4,g8f6,e1g1", { from: { row: 0, col: 5 }, to: { row: 1, col: 4 } });

// 6. Brancas: Re1. HistArico: "...f1e1"
//    IA responde: b5
openingBook.set("e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4,g8f6,e1g1,f8e7,f1e1", { from: { row: 1, col: 1 }, to: { row: 3, col: 1 } });

// 7. Brancas: Bb3. HistArico: "...a4b3"
//    IA responde: O-O (Roque pequeno das pretas)
openingBook.set("e2e4,e7e5,g1f3,b8c6,f1b5,a7a6,b5a4,g8f6,e1g1,f8e7,f1e1,b7b5,a4b3", { type: 'castle-short' });

// --- OUTRAS LINHAS DE ABERTURA ---
openingBook.set("d2d4", { from: { row: 1, col: 3 }, to: { row: 3, col: 3 } }); // 1. d4 -> Resposta: d5
// ... vocA pode adicionar mais linhas aqui ...
// Precisamos de uma forma de registrar o histArico de jogadas
let moveHistory = [];

// Tabela de TransposiAAo para armazenar posiAAes jA calculadas
const transpositionTable = new Map();

// Zobrist Hashing: uma forma de dar um ID (hash) Anico para cada posiAAo do tabuleiro.
// NAo se preocupe com os detalhes, apenas saiba que isso cria uma "impressAo digital" para cada posiAAo.
const pieceKeys = {};
const turnKey = Math.floor(Math.random() * Number.MAX_SAFE_INTEGER);

const getNow = (typeof performance !== 'undefined' && performance.now) ? () => performance.now() : () => Date.now();
let searchDeadline = Number.POSITIVE_INFINITY;
let maxNodes = Number.POSITIVE_INFINITY;
let nodesVisited = 0;

function resetSearchLimits(timeBudgetMs, nodeBudget) {
    if (typeof timeBudgetMs === 'number' && timeBudgetMs > 0) {
        searchDeadline = getNow() + timeBudgetMs;
    } else {
        searchDeadline = Number.POSITIVE_INFINITY;
    }
    if (typeof nodeBudget === 'number' && nodeBudget > 0) {
        maxNodes = nodeBudget;
    } else {
        maxNodes = Number.POSITIVE_INFINITY;
    }
    nodesVisited = 0;
}

function timeExceeded() {
    if (Number.isFinite(maxNodes) && nodesVisited >= maxNodes) return true;
    if (Number.isFinite(searchDeadline) && getNow() >= searchDeadline) return true;
    return false;
}

/**
 * Cria uma cApia profunda e correta do tabuleiro, preservando 'undefined'.
 * @param {Array<Array<string>>} board - O tabuleiro a ser copiado.
 * @returns {Array<Array<string>>} Uma nova instAncia do tabuleiro.
 */
function deepCopyBoard(board) {
    const newBoard = [];
    for (let i = 0; i < 8; i++) {
        newBoard.push([...board[i]]); // Copia cada linha individualmente
    }
    return newBoard;
}


function countRepetitionsInLine(hash, line) {
    let c = 0;
    for (const h of line) { // [cite: 646]
        if (h === hash) c++;
    }
    return c; // [cite: 647]
}

/**
 * Ordena os movimentos para otimizar a poda Alfa-Beta.
 * A heurAstica mais simples e eficaz A verificar capturas primeiro.
 * @param {Array<object>} moves - A lista de movimentos a ser ordenada.
 * @param {Array<Array<string>>} board - O tabuleiro para verificar se um lance A captura.
 * @returns {Array<object>} A lista de movimentos ordenada.
 */
// Em IA.js
function orderMoves(moves, board, depth) { // Adiciona 'depth' como parAmetro
    const scoredMoves = moves.map(move => {
        let score = 0;
        const targetPiece = board[move.to.row][move.to.col];

        if (targetPiece !== undefined) { // A uma captura
            score = 10 * Math.abs(pieceValues[targetPiece]) - Math.abs(pieceValues[move.piece]);
        } else { // NAo A captura, vamos ver se A um "killer move"
            if (killerMoves[depth][0] && areMovesEqual(move, killerMoves[depth][0])) {
                score = 90; // Prioridade alta para o primeiro killer
            } else if (killerMoves[depth][1] && areMovesEqual(move, killerMoves[depth][1])) {
                score = 80; // Prioridade um pouco menor para o segundo
            }
        }
        return { move, score };
    });

    scoredMoves.sort((a, b) => b.score - a.score);
    return scoredMoves.map(sm => sm.move);
}

// Nova funAAo auxiliar para comparar objetos de movimento
function areMovesEqual(move1, move2) {
    return move1.from.row === move2.from.row &&
           move1.from.col === move2.from.col &&
           move1.to.row === move2.to.row &&
           move1.to.col === move2.to.col;
}

/**
 * Avalia a seguranAa do rei, penalizando posiAAes onde o rei estA exposto.
 * @param {number} kingRow - Linha do rei.
 * @param {number} kingCol - Coluna do rei.
 * @param {string} kingColor - 'white' ou 'black'.
 * @param {Array<Array<string>>} board - O tabuleiro.
 * @returns {number} Uma pontuaAAo de penalidade (sempre 0 ou negativa).
 */
function evaluateKingSafety(kingRow, kingCol, kingColor, board) {
    let penalty = 0;
    const enemyColor = kingColor === 'white' ? 'black' : 'white';

    // HeurAstica simples: Verifica as 8 casas ao redor do rei.
    // Reis expostos sAo um grande problema.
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
// Em IA.js

function generateAllLegalMoves(color, currentBoard) {
    const legalMoves = [];
    const playerPieces = (color === 'white') ? ['P', 'N', 'B', 'R', 'Q', 'K'] : ['p', 'n', 'b', 'r', 'q', 'k'];

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = currentBoard[r][c];
            if (piece && playerPieces.includes(piece)) {
                // Em vez de um loop 8x8 aqui, vamos gerar movimentos especAficos
                const movesForPiece = getMovesForPiece(piece, r, c, currentBoard);
                legalMoves.push(...movesForPiece);
            }
        }
    }
    return legalMoves;
}

// NOVA FUNAAO AUXILIAR: Gera lances para uma peAa especAfica
function getMovesForPiece(piece, r, c, board) {
    const moves = [];
    const pieceType = piece.toLowerCase();

    const generate = (promoPiece = null) => {
        // Gera o objeto de movimento, incluindo promoAAo se houver
        return (toRow, toCol) => {
            const move = { piece, from: { row: r, col: c }, to: { row: toRow, col: toCol } };
            if (promoPiece) move.promotion = promoPiece;

            // A validaAAo final de seguranAa continua essencial
            if (isLegalMove(piece, r, c, toRow, toCol, board, move)) {
                moves.push(move);
            }
        };
    };

    // LAgica de geraAAo especAfica por peAa
    if (pieceType === 'p') {
        const dir = (piece === 'P') ? -1 : 1;
        const startRow = (piece === 'P') ? 6 : 1;
        const promotionRow = (piece === 'P') ? 0 : 7;
        const promotions = (piece === 'P') ? ['Q', 'R', 'B', 'N'] : ['q', 'r', 'b', 'n'];

        // AvanAo de uma casa
        if (board[r + dir] && board[r + dir][c] === undefined) {
            if (r + dir === promotionRow) promotions.forEach(p => generate(p)(r + dir, c));
            else generate()(r + dir, c);
        }
        // AvanAo duplo
        if (r === startRow && board[r + dir][c] === undefined && board[r + 2 * dir][c] === undefined) {
            generate()(r + 2 * dir, c);
        }
        // Capturas
        [-1, 1].forEach(colOffset => {
            if (board[r + dir] && board[r + dir][c + colOffset] !== undefined) {
                if (r + dir === promotionRow) promotions.forEach(p => generate(p)(r + dir, c + colOffset));
                else generate()(r + dir, c + colOffset);
            }
            // En Passant
            if (enPassantTarget && r + dir === enPassantTarget.row && c + colOffset === enPassantTarget.col) {
                generate()(r + dir, c + colOffset);
            }
        });
    } else if (pieceType === 'r' || pieceType === 'q' || pieceType === 'b' || pieceType === 'k') {
        const directions = {
            'r': [[-1, 0], [1, 0], [0, -1], [0, 1]],
            'b': [[-1, -1], [-1, 1], [1, -1], [1, 1]],
            'q': [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]],
            'k': [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]
        };
        const isSliding = pieceType !== 'k';

        directions[pieceType].forEach(dir => {
            let cr = r + dir[0], cc = c + dir[1];
            while (cr >= 0 && cr < 8 && cc >= 0 && cc < 8) {
                generate()(cr, cc);
                if (board[cr][cc] !== undefined) break; // Para peAas deslizantes, pare se encontrar outra peAa
                if (!isSliding) break; // Para o rei, sA anda uma casa
                cr += dir[0];
                cc += dir[1];
            }
        });
        // LAgica de Roque para o Rei
        if(pieceType === 'k') generate()(r, c+2), generate()(r, c-2);
    } else if (pieceType === 'n') {
        const knightMoves = [[-2, -1], [-2, 1], [2, -1], [2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2]];
        knightMoves.forEach(m => {
            const tr = r + m[0], tc = c + m[1];
            if (tr >= 0 && tr < 8 && tc >= 0 && tc < 8) generate()(tr, tc);
        });
    }
    return moves;
}


// Dentro de ia.js

// LAgica do NAvel 1: Encontra um movimento aleatArio
function findRandomMove(allMoves) {
    return allMoves[Math.floor(Math.random() * allMoves.length)];
}

// LAgica do NAvel 2: Encontra o movimento "guloso"
function findGreedyMove(allMoves, board) {
    let bestMove = null;
    let bestScore = -Infinity; // A IA (preta) quer maximizar o score

    for (const move of allMoves) {
        // Simula o movimento
        const tempBoard = deepCopyBoard(board);
        tempBoard[move.to.row][move.to.col] = move.piece;
        tempBoard[move.from.row][move.from.col] = undefined;

        const score = evaluateBoard(tempBoard); // VocA jA tem a funAAo evaluateBoard

        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }
    }
    // Se nenhum movimento melhora o score, retorna um aleatArio para nAo travar
    return bestMove || findRandomMove(allMoves);
}


// Em IA.js
function makeComputerMove() {
    transpositionTable.clear();

    if (gameOver || currentTurn !== 'black') return;

    ply++; // tracking half-moves

    const historyKey = moveHistory.join(',');
    console.log('Procurando no livro de aberturas com a chave:', historyKey);

    if (openingBook.has(historyKey)) {
        const bookMove = openingBook.get(historyKey);
        console.log('Jogada encontrada no livro!', bookMove);

        if (bookMove.type === 'castle-short') {
            const row = 0;
            board[row][6] = board[row][4];
            board[row][4] = undefined;
            board[row][5] = board[row][7];
            board[row][7] = undefined;
            blackKingMoved = true;
            blackHasCastled = true;
            moveHistory.push('e8g8');
        } else {
            const { from, to } = bookMove;
            const piece = board[from.row][from.col];
            board[to.row][to.col] = piece;
            board[from.row][from.col] = undefined;
            updateEnPassantTarget(piece, from.row, to.row, to.col);
            const moveString = `${String.fromCharCode(97 + from.col)}${8 - from.row}${String.fromCharCode(97 + to.col)}${8 - to.row}`;
            moveHistory.push(moveString);
        }

        renderBoard();
        currentTurn = 'white';
        updateGameMessage('Sua vez (Brancas)');
        announceCheck();
        return;
    }

    const allMoves = generateAllLegalMoves('black', board);
    if (allMoves.length === 0) {
        console.log('Fim de jogo! A IA nao tem movimentos.');
        return;
    }

    let chosenMove = null;

    if (aiDifficulty >= 3) {
        const depthTarget = aiDifficulty >= 4 ? Math.min(4 + Math.max(aiDifficulty - 4, 0), 6) : 3;
        const baseBudget = aiDifficulty >= 4 ? 1400 : 900;
        const extraBudget = Math.max(0, aiDifficulty - 4) * 250;
        const nodeBudget = aiDifficulty >= 4 ? 60000 + Math.max(0, aiDifficulty - 4) * 15000 : 45000;
        resetSearchLimits(baseBudget + extraBudget, nodeBudget);

        for (let currentDepth = 1; currentDepth <= depthTarget; currentDepth++) {
            if (timeExceeded()) break;
            const bestMoveForDepth = findBestMoveMinimax(board, currentDepth);
            if (bestMoveForDepth) {
                chosenMove = bestMoveForDepth;
            }
            console.log(`Profundidade ${currentDepth} concluida. Melhor lance ate agora:`, chosenMove);
            if (timeExceeded()) break;
        }
    } else {
        resetSearchLimits(null, null);
    }

    switch (aiDifficulty) {
        case 1:
            console.log('IA Nivel 1 (Aleatorio) esta jogando...');
            chosenMove = findRandomMove(allMoves);
            break;
        case 2:
            console.log('IA Nivel 2 (Gulosa) esta jogando...');
            chosenMove = findGreedyMove(allMoves, board);
            break;
        default:
            if (!chosenMove) {
                const fallbackDepth = aiDifficulty === 3 ? 3 : 4;
                const fallbackBudget = aiDifficulty >= 4 ? 1000 : 0;
                const fallbackNodes = aiDifficulty >= 4 ? 40000 : Number.POSITIVE_INFINITY;
                resetSearchLimits(fallbackBudget, fallbackNodes);
                chosenMove = findBestMoveMinimax(board, fallbackDepth);
            }
            break;
    }

    console.log('IA escolheu o movimento final:', chosenMove);
    resetSearchLimits(null, null);

    if (!chosenMove) {
        chosenMove = findRandomMove(allMoves);
    }

    if (chosenMove) {
        const { piece, from, to } = chosenMove;
        const capturedPiece = board[to.row][to.col]; // Guarde a peAa antes de sobrescrevA-la
        // ... (cAdigo que executa o movimento) ...

        // ***** NOVO: ATUALIZA FLAGS SE A TORRE FOR CAPTURADA *****
        if (capturedPiece === 'R') { // A IA (preta) capturou uma torre branca
            if (to.row === 7 && to.col === 0) whiteRookMovedLeft = true;// [cite: 732]
            if (to.row === 7 && to.col === 7) whiteRookMovedRight = true;// [cite: 732]
        }
        // ***** FIM DA ATUALIZAAAO *****
        
        // Move a peAa principal (rei, peAo, etc.)
        board[to.row][to.col] = chosenMove.promotion ? chosenMove.promotion : piece;
        board[from.row][from.col] = undefined;

        // ***** CORREAAO PRINCIPAL ADICIONADA AQUI *****
        // Se a jogada foi um roque, precisamos mover a torre tambAm.
        if (piece.toUpperCase() === 'K' && Math.abs(to.col - from.col) === 2) {
            blackHasCastled = true; // A flag que jA tAnhamos
            
            // Verifica se foi roque curto (rei move para a direita, coluna 6)
            if (to.col === 6) { 
                board[from.row][5] = board[from.row][7]; // Move a torre de h8 para f8
                board[from.row][7] = undefined;
            } else { // SenAo, foi roque longo (rei move para a esquerda, coluna 2)
                board[from.row][3] = board[from.row][0]; // Move a torre de a8 para d8
                board[from.row][0] = undefined;
            }
        }
        // ***** FIM DA CORREAAO *****

        updateEnPassantTarget(piece, from.row, to.row, to.col);
        
        const moveString = `${String.fromCharCode(97 + from.col)}${8 - from.row}${String.fromCharCode(97 + to.col)}${8 - to.row}`;
        moveHistory.push(moveString);
        
        renderBoard();
        currentTurn = 'white';
        updateGameMessage("Sua vez (Brancas)");
        
        const opponentColor = currentTurn === 'white' ? 'black' : 'white';
        
        if (isCheckmate(opponentColor, board)) {
            return;
        }
        announceCheck(opponentColor);
    } else {
        console.error("A IA nAo conseguiu escolher um movimento!");
    }
}


// Em ia.js, substitua sua funAAo evaluateBoard por esta

const pieceValues = {
    'p': 100, 'n': 320, 'b': 330, 'r': 500, 'q': 900, 'k': 20000,
    'P': -100, 'N': -320, 'B': -330, 'R': -500, 'Q': -900, 'K': -20000
};



// Em IA.js

// ===================================================================
// ==           BLOCO DE AVALIAAAO ESTRATAGICA AVANAADA             ==
// ===================================================================

// Tabela de posiAAo para o Rei no FINAL do jogo (Rei ativo)
const kingPSTEndgame = [
    [-50,-40,-30,-20,-20,-30,-40,-50], [-30,-20,-10,  0,  0,-10,-20,-30],
    [-30,-10, 20, 30, 30, 20,-10,-30], [-30,-10, 30, 40, 40, 30,-10,-30],
    [-30,-10, 30, 40, 40, 30,-10,-30], [-30,-10, 20, 30, 30, 20,-10,-30],
    [-30,-30,  0,  0,  0,  0,-30,-30], [-50,-30,-30,-30,-30,-30,-30,-50]
];

/**
 * FUNAAO AUXILIAR PRINCIPAL
 * Gera um mapa de ataque para um jogador, mostrando todas as casas que ele ataca.
 * Retorna um Map onde a chave A "linha,coluna" e o valor A o nAmero de atacantes.
 */
function generateAttackInfo(board, color) {
    const attackMap = new Map();
    const allMoves = generateAllLegalMoves(color, board);

    for (const move of allMoves) {
        const pieceType = move.piece.toLowerCase();
        if (pieceType === 'p' && move.to.col === move.from.col) {
            continue;
        }

        const key = `${move.to.row},${move.to.col}`;
        attackMap.set(key, (attackMap.get(key) || 0) + 1);
    }
    return { map: attackMap, moves: allMoves.length };
}


/**
 * O CAREBRO FINAL DA IA
 * Esta funAAo avalia a posiAAo com base em mAltiplos fatores estratAgicos.
 */
function evaluateBoard(board) {
    let totalScore = 0;
    const gamePhase = getGamePhase(board);

    // Gera os mapas de ataque uma Anica vez para serem usados por vArias heurAsticas
    const whiteInfo = generateAttackInfo(board, 'white');
    const blackInfo = generateAttackInfo(board, 'black');
    const whiteAttackMap = whiteInfo.map;
    const blackAttackMap = blackInfo.map;
    const whiteMobility = whiteInfo.moves;
    const blackMobility = blackInfo.moves;

    // --- AVALIAAAO BASE (MATERIAL + POSIAAO ESTATICA) ---
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = board[row][col];
            if (piece) {
                totalScore += pieceValues[piece];
                const isWhite = piece === piece.toUpperCase();
                const pieceType = piece.toLowerCase();
                let pst;

                if (pieceType === 'k' && gamePhase === 'endgame') {
                    pst = kingPSTEndgame;
                } else {
                    switch (pieceType) {
                        case 'p': pst = pawnPST; break;
                        case 'n': pst = knightPST; break;
                        case 'b': pst = bishopPST; break;
                        case 'r': pst = rookPST; break;
                        case 'q': pst = queenPST; break;
                        case 'k': pst = kingPST; break;
                    }
                }
                if (pst) {
                    if (isWhite) totalScore += pst[row][col];
                    else totalScore -= pst[7 - row][col];
                }
            }
        }
    }

    // --- HEURASTICAS DE ATAQUE E ESTRATAGIA ---
    const whiteKingPos = findKing('white', board);
    const blackKingPos = findKing('black', board);

    // Seguranca de pecas e equilibrio de trocas
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = board[row][col];
            if (!piece) continue;
            if (piece.toLowerCase() === 'k') continue;
            const key = `${row},${col}`;
            const baseValue = Math.abs(pieceValues[piece]);
            if (piece === piece.toLowerCase()) {
                const attackers = whiteAttackMap.get(key) || 0;
                const defenders = blackAttackMap.get(key) || 0;
                if (attackers > defenders) {
                    totalScore -= Math.round(baseValue * 0.35) * (attackers - defenders);
                } else if (attackers > 0 && defenders >= attackers) {
                    totalScore += Math.round(baseValue * 0.15);
                }
            } else {
                const attackers = blackAttackMap.get(key) || 0;
                const defenders = whiteAttackMap.get(key) || 0;
                if (attackers > defenders) {
                    totalScore += Math.round(baseValue * 0.35) * (attackers - defenders);
                } else if (attackers > 0 && defenders >= attackers) {
                    totalScore -= Math.round(baseValue * 0.15);
                }
            }
        }
    }

    // Coordenacao ofensiva perto do rei branco
    if (whiteKingPos) {
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = board[row][col];
                if (!piece || piece !== piece.toLowerCase() || piece === 'k' || piece === 'p') continue;
                const distance = Math.abs(whiteKingPos.row - row) + Math.abs(whiteKingPos.col - col);
                if (distance <= 2) {
                    const key = `${row},${col}`;
                    const attackers = whiteAttackMap.get(key) || 0;
                    const defenders = blackAttackMap.get(key) || 0;
                    if (defenders >= attackers) {
                        totalScore += 10 + (2 - distance) * 3;
                    }
                }
            }
        }
    }

    if (whiteKingPos) {
        // 1. ATAQUE AO "ANEL DO REI" BRANCO (COORDENAAAO)
        // A IA (pretas) ganha pontos por atacar as casas ao redor do rei branco.
        const whiteKingRing = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
        for(const offset of whiteKingRing) {
            const key = `${whiteKingPos.row + offset[0]},${whiteKingPos.col + offset[1]}`;
            if (blackAttackMap.has(key)) {
                // BAnus por cada peAa atacando o anel. BAnus maior para 2+ peAas (ataque coordenado).
                totalScore += blackAttackMap.get(key) * 18;
            }
        }
    }
    
    if (blackKingPos) {
        // 2. SEGURANAA DO PRAPRIO REI (defesa)
        // A IA (pretas) perde pontos se seu prAprio rei estiver vulnerAvel.
        const blackKingRing = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
        for(const offset of blackKingRing) {
            const key = `${blackKingPos.row + offset[0]},${blackKingPos.col + offset[1]}`;
            if (whiteAttackMap.has(key)) {
                totalScore -= whiteAttackMap.get(key) * 18;
            }
        }
    }

    // 3. BANUS PARA PEAAS MENORES ATIVAS (DESENVOLVIMENTO)
    // Recompensa cavalos e bispos que controlam o centro ou estAo em posiAAes ativas.
    // Esta A uma forma mais inteligente de incentivar o desenvolvimento.
    for(const [key, value] of blackAttackMap.entries()){
        const [row, col] = key.split(',').map(Number);
        if(row >= 2 && row <= 5 && col >= 2 && col <= 5){ // Se a peAa ataca o centro expandido
            totalScore += value * 7; // Bonus para a IA atacar o centro
        }
    }
     for(const [key, value] of whiteAttackMap.entries()){
        const [row, col] = key.split(',').map(Number);
        if(row >= 2 && row <= 5 && col >= 2 && col <= 5){ // Se a peAa ataca o centro expandido
            totalScore -= value * 7; // Penalidade para a IA quando o adversario controla o centro
        }
    }
    
    // Incentivar desenvolvimento agressivo das pecas menores pretas
    for (let col = 0; col < 8; col++) {
        const backPiece = board[0][col];
        if (backPiece === 'n' || backPiece === 'b') totalScore -= 20;
    }
    for (let row = 2; row < 7; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = board[row][col];
            if (piece === 'n' || piece === 'b') totalScore += 6;
            if (piece === 'N' || piece === 'B') totalScore -= 6;
        }
    }

    // Empurrar peoes pretos para o campo adversario e punir peoes brancos avancados
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = board[row][col];
            if (piece === 'p' && row >= 3) totalScore += (row - 2) * 5;
            if (piece === 'P' && row <= 4) totalScore -= (5 - row) * 5;
        }
    }

    // Recompensa torres e damas pretas em colunas abertas e penaliza o adversario
    for (let col = 0; col < 8; col++) {
        let blackPawnInFile = false;
        let whitePawnInFile = false;
        for (let row = 0; row < 8; row++) {
            const piece = board[row][col];
            if (piece === 'p') blackPawnInFile = true;
            if (piece === 'P') whitePawnInFile = true;
        }
        if (!blackPawnInFile) {
            for (let row = 0; row < 8; row++) {
                const piece = board[row][col];
                if (piece === 'r') totalScore += 12;
                if (piece === 'q') totalScore += 6;
            }
        }
        if (!whitePawnInFile) {
            for (let row = 0; row < 8; row++) {
                const piece = board[row][col];
                if (piece === 'R') totalScore -= 12;
                if (piece === 'Q') totalScore -= 6;
            }
        }
    }

    // Mobilidade relativa ajuda a coordenar ataques
    totalScore += (blackMobility - whiteMobility) * 3;

    if (whiteKingPos && isKingUnderAttack(whiteKingPos.row, whiteKingPos.col, board[whiteKingPos.row][whiteKingPos.col], board)) {
        totalScore += 60;
    }
    if (blackKingPos && isKingUnderAttack(blackKingPos.row, blackKingPos.col, board[blackKingPos.row][blackKingPos.col], board)) {
        totalScore -= 60;
    }
    if (blackKingPos && blackKingPos.row > 1 && !blackHasCastled) {
        totalScore -= 25 * (blackKingPos.row - 1);
    }

    // BAnus de roque continua importante
    if (blackHasCastled) totalScore += 50;

    return totalScore;
}



// Em IA.js

function findBestMoveMinimax(board, depth) {
    let bestScore = -Infinity;
    let bestMoves = [];
    let allMoves = generateAllLegalMoves('black', board);
    allMoves = orderMoves(allMoves, board, depth);
    if (depth >= 4 && allMoves.length > 28) {
        allMoves = allMoves.slice(0, 28);
    }

    const gamePhase = getGamePhase(board);

    // --- CAREBRO DE ABERTURA: LAGICA DE OBJETIVOS PRIORITARIOS ---
    if (gamePhase === 'opening') {
        const openingScores = new Map();

        for (const move of allMoves) {
            if (timeExceeded()) break;
            let score = 0;
            const pieceType = move.piece.toLowerCase();
            
            // PRIORIDADE MAXIMA: ROQUE
            if (pieceType === 'k' && Math.abs(move.to.col - move.from.col) === 2) {
                score += 200;
            }
            // PRIORIDADE 2: DESENVOLVER CAVALOS PARA CASAS NATURAIS (c6, f6)
            else if (pieceType === 'n' && (move.from.row === 0) && (move.to.row === 2 && (move.to.col === 2 || move.to.col === 5))) {
                score += 180;
            }
            // PRIORIDADE 3: MOVER PEAES CENTRAIS 'e' ou 'd'
            else if (pieceType === 'p' && (move.from.col === 4 || move.from.col === 3)) {
                score += 150;
            }
            // PRIORIDADE 4: DESENVOLVER BISPOS
            else if (pieceType === 'b' && move.from.row === 0) {
                score += 120;
            }

            // PENALIDADES FORTES PARA LANCES RUINS NA ABERTURA
            if (pieceType === 'q' && ply < 16) score -= 150; // Mover rainha cedo
            if (pieceType === 'r' && !blackHasCastled) score -= 100; // Mover torre antes do roque
            
            // Penalidade enorme por regredir uma peAa desenvolvida
            if ((pieceType === 'n' || pieceType === 'b') && move.to.row === 0) {
                score -= 250;
            }
            
            openingScores.set(move, score);
        }

        // Agora, usamos o cAlculo tAtico do minimax apenas como um DESEMPATE
        for (const [move, openingScore] of openingScores.entries()) {
            if (timeExceeded()) break;
            const tempBoard = deepCopyBoard(board);
            tempBoard[move.to.row][move.to.col] = move.piece; // PromoAAo nAo acontece na abertura
            tempBoard[move.from.row][move.from.col] = undefined;
            
            const tacticalScore = minimax(tempBoard, depth - 1, -Infinity, Infinity, false, []);
            const finalScore = openingScore + (tacticalScore / 10); // Reduzimos o peso da tAtica

            if (finalScore > bestScore) {
                bestScore = finalScore;
                bestMoves = [move];
            } else if (finalScore === bestScore) {
                bestMoves.push(move);
            }
        }
    } else {
        // --- CAREBRO DE MEIO-JOGO E FINAL (LAGICA ANTERIOR) ---
        for (const move of allMoves) {
            if (timeExceeded()) break;
            const tempBoard = deepCopyBoard(board);
            tempBoard[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
            tempBoard[move.from.row][move.from.col] = undefined;
            let score = minimax(tempBoard, depth - 1, -Infinity, Infinity, false, []);

            if (score > bestScore) {
                bestScore = score;
                bestMoves = [move];
            } else if (score === bestScore) {
                bestMoves.push(move);
            }
        }
    }

    // LAgica final para escolher o movimento
    if (bestMoves.length > 0) {
        return bestMoves[Math.floor(Math.random() * bestMoves.length)];
    }
    return findRandomMove(allMoves);
}



function minimax(board, depth, alpha, beta, isMaximizingPlayer, hashLine = []) {
    nodesVisited++;
    if (timeExceeded()) {
        return evaluateBoard(board);
    }
    const hash = computeHash(board);
    const color = isMaximizingPlayer ? 'black' : 'white';

    // VERIFICAAAO ANTI-REPETIAAO
    const reps = countRepetitionsInLine(hash, hashLine);
    if (reps >= 2) { // Se jA vimos esta posiAAo 2 vezes na simulaAAo... [cite: 649]
        return 0; // ...consideramos empate para evitar um terceiro movimento repetido. [cite: 650]
    }

    let   allMoves = generateAllLegalMoves(color, board);
    allMoves = orderMoves(allMoves, board, depth);

    // 1. VERIFICA NA TABELA ANTES DE CALCULAR
    if (transpositionTable.has(hash) && transpositionTable.get(hash).depth >= depth) {
        return transpositionTable.get(hash).score;
    }

    if (depth === 0) {
        // Em vez de parar, iniciamos uma busca mais limitada apenas por capturas
        return quiescence(board, alpha, beta, isMaximizingPlayer)
    }

    // CONDIAAO DE PARADA CORRIGIDA
    if (allMoves.length === 0) {
        const kingPos = findKing(color, board); // Usa o 'board' da simulaAAo
        // A verificaAAo de ataque tambAm usa o 'board' da simulaAAo
        if (kingPos && isKingUnderAttack(kingPos.row, kingPos.col, board[kingPos.row][kingPos.col], board)) {
            return isMaximizingPlayer ? -99999 : 99999;
        } else {
            return 0; // Empate
        }
    }

    if (depth === 0) {
       // Em vez de parar, iniciamos uma busca mais limitada apenas por capturas
        return quiescence(board, alpha, beta, isMaximizingPlayer)
    }

    // ***** NOVO: EXTENSAO EM XEQUE *****
    const kingPos = findKing(color, board);
    if (kingPos && isKingUnderAttack(kingPos.row, kingPos.col, board[kingPos.row][kingPos.col], board)) {
        depth++; // Se estamos em xeque, pensamos um nAvel a mais de profundidade.
    }
    // ***** FIM DA EXTENSAO *****

    if (depth === 0) {
        return quiescence(board, alpha, beta, isMaximizingPlayer);
    }

    if (isMaximizingPlayer) {
        let maxScore = -Infinity;
        for (const move of allMoves) {
            if (timeExceeded()) break;
            const tempBoard = deepCopyBoard(board);
            tempBoard[move.to.row][move.to.col] = move.piece;
            tempBoard[move.from.row][move.from.col] = undefined;
            const nextLine = [...hashLine, hash]; // Cria a nova linha de histArico
            const score = minimax(tempBoard, depth - 1, alpha, beta, false, nextLine);
            maxScore = Math.max(maxScore, score);
            alpha = Math.max(alpha, score);
            if (beta <= alpha) {
                // Se este lance causou uma poda e nAo A uma captura, A um "killer move"
                if (!isCaptureMove(move, board)) {
                 // Salva o killer move
                    killerMoves[depth][1] = killerMoves[depth][0];
                    killerMoves[depth][0] = move;
                }
                break; // Poda!
            }
        }
        transpositionTable.set(hash, { depth: depth, score: maxScore });
        return maxScore;
    } else {
        let minScore = Infinity;
        for (const move of allMoves) {
            if (timeExceeded()) break;
            const tempBoard = deepCopyBoard(board);
            tempBoard[move.to.row][move.to.col] = move.piece;
            tempBoard[move.from.row][move.from.col] = undefined;
            const nextLine =[...hashLine, hash];
            const score = minimax(tempBoard, depth - 1, alpha, beta, true, nextLine);
            minScore = Math.min(minScore, score);
            beta = Math.min(beta, score);
            if (beta <= alpha) {
                // Se este lance causou uma poda e nAo A uma captura, A um "killer move"
                if (!isCaptureMove(move, board)) {
                 // Salva o killer move
                    killerMoves[depth][1] = killerMoves[depth][0];
                    killerMoves[depth][0] = move;
                }
                break; // Poda!
            }
        }
        transpositionTable.set(hash, { depth: depth, score: minScore });
        return minScore;
    }
}


// VariAvel para contar os lances (ply count)
let ply = 0;

function getGamePhase(board) {
    const pieceCount = board.flat().filter(p => p !== undefined).length;

    // Se a contagem de lances (ply) for baixa, estamos na abertura.
    if (ply < 20) {
        return 'opening';
    }
    // Se muitas peAas foram capturadas, estamos no final.
    if (pieceCount < 12) {
        return 'endgame';
    }
    // Caso contrArio, A meio-jogo.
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
initZobrist(); // Inicializa as chaves aleatArias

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
    // Inclui o turno no hash, pois a mesma posiAAo pode ter pontuaAAes diferentes dependendo de quem joga.
    if (currentTurn === 'white') {
        hash ^= turnKey;
    }
    return hash;
}

// Em IA.js

function isCaptureMove(move, board) {
    return board[move.to.row][move.to.col] !== undefined; // Uma captura mira uma casa ocupada
}

function quiescence(board, alpha, beta, isMaximizingPlayer) {
    nodesVisited++;
    if (timeExceeded()) {
        return evaluateBoard(board);
    }
    let standPat = evaluateBoard(board); // AvaliaAAo estAtica da posiAAo atual [cite: 675]

    if (isMaximizingPlayer) {
        if (standPat >= beta) return beta;
        if (standPat > alpha) alpha = standPat; //[cite: 676]
    } else {
        if (standPat <= alpha) return alpha;
        if (standPat < beta) beta = standPat;// [cite: 677]
    }

    const color = isMaximizingPlayer ? 'black' : 'white';
    // Gera apenas os movimentos de captura para explorar
    let captureMoves = generateAllLegalMoves(color, board).filter(m => isCaptureMove(m, board));
    captureMoves = orderMoves(captureMoves, board, 0); // Ordena as capturas para mAxima eficiAncia

    for (const move of captureMoves) {
        const temp = deepCopyBoard(board);
        temp[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
        temp[move.from.row][move.from.col] = undefined;

        // Chama a si mesma, nAo o minimax
        const score = quiescence(temp, alpha, beta, !isMaximizingPlayer);

        if (isMaximizingPlayer) {
            if (score > alpha) alpha = score;
            if (alpha >= beta) return beta;// [cite: 682]
        } else {
            if (score < beta) beta = score;
            if (alpha >= beta) return alpha; //[cite: 683]
        }
    }
    return isMaximizingPlayer ? alpha : beta; //[cite: 684]
}