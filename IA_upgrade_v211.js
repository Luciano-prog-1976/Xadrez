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



// [profundidade][índice] -> armazena até 2 "killer moves" por profundidade
const killerMoves = Array(10).fill(null).map(() => [null, null]);

// Tabela de histórico para ordenação de movimentos (History Heuristic).
// As chaves são strings de 4 dígitos representando casa origem e destino (rowcolrowcol),
// e os valores são contadores de quanto um lance ajudou a causar uma poda beta.  Estes
// valores serão utilizados em orderMoves para aumentar a prioridade de lances
// silenciosos (não capturas) que já se mostraram eficazes em podas passadas.
const historyTable = {};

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


function countRepetitionsInLine(hash, line) {
    let c = 0;
    for (const h of line) { // [cite: 646]
        if (h === hash) c++;
    }
    return c; // [cite: 647]
}

/**
 * Ordena os movimentos para otimizar a poda Alfa-Beta.
 * A heurística mais simples e eficaz é verificar capturas primeiro.
 * @param {Array<object>} moves - A lista de movimentos a ser ordenada.
 * @param {Array<Array<string>>} board - O tabuleiro para verificar se um lance é captura.
 * @returns {Array<object>} A lista de movimentos ordenada.
 */
// Em IA.js
function orderMoves(moves, board, depth) { // Adiciona 'depth' como parâmetro
    // Ordena movimentos aplicando penalizações adicionais para
    // deslocamentos prematuros de rei, rainha e torres que não capturam
    // e não dão cheque.  Também dá prioridade a capturas e killer moves.
    const scoredMoves = moves.map((move) => {
        let score = 0;
        const targetPiece = board[move.to.row][move.to.col];
        const piece = move.piece;
        const lower = piece.toLowerCase();

        // Determina meio‑lances atuais (ply) para fases iniciais
        let currentPly = 0;
        if (typeof global !== 'undefined' && typeof global.ply === 'number') {
            currentPly = global.ply;
        } else if (typeof window !== 'undefined' && typeof window.ply === 'number') {
            currentPly = window.ply;
        }

        // 1. Capturas ganham prioridade baseando-se em MVV-LVA
        if (targetPiece !== undefined) {
            score += 10 * Math.abs(pieceValues[targetPiece]) - Math.abs(pieceValues[piece]);
        }

        // 2. Killer moves na mesma profundidade
        if (!targetPiece) {
            if (killerMoves[depth][0] && areMovesEqual(move, killerMoves[depth][0])) {
                score += 90;
            } else if (killerMoves[depth][1] && areMovesEqual(move, killerMoves[depth][1])) {
                score += 80;
            }
        }

        // 3. Penalização pesada para rei/rainha/torre antes de desenvolver menores
        const isCapture = targetPiece !== undefined;
        const isCastling = (lower === 'k' && Math.abs(move.to.col - move.from.col) === 2 && move.from.row === move.to.row);
        // Penaliza deslocamentos prematuros de peças pesadas (rei, rainha e torre) sem captura ou roque.
        // Movimentos precoces dessas peças tendem a deixar o rei exposto ou perder tempos preciosos.
        if (!isCapture && !isCastling && currentPly < 50) {
            // Rei não deve sair de e8 antes de rocar; penalização extremamente alta.
            if (lower === 'k') score -= 10000;
            // Rainha cedo é alvo fácil e atrapalha outras peças.
            if (lower === 'q') score -= 6000;
            // Torress não devem sair antes de conectar com o roque e abertura do centro.
            if (lower === 'r') score -= 5000;
        }

        // 4. Heurística de histórico: para movimentos silenciosos que não são capturas,
        // adiciona um valor baseado no histórico de cortes beta.  Lances que
        // frequentemente resultaram em uma poda alfa‑beta em buscas anteriores
        // recebem um bônus e serão examinados mais cedo.  Isto ajuda o motor a
        // priorizar lances promissores que já se mostraram eficazes.
        if (!isCapture) {
            const keyHist = `${move.from.row}${move.from.col}${move.to.row}${move.to.col}`;
            if (historyTable[keyHist]) {
                score += historyTable[keyHist];
            }
        }

        return { move, score };
    });

    scoredMoves.sort((a, b) => b.score - a.score);
    return scoredMoves.map((sm) => sm.move);
}

// Nova função auxiliar para comparar objetos de movimento
function areMovesEqual(move1, move2) {
    return move1.from.row === move2.from.row &&
           move1.from.col === move2.from.col &&
           move1.to.row === move2.to.row &&
           move1.to.col === move2.to.col;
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
// Em IA.js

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

// NOVA FUNÇÃO AUXILIAR: Gera lances para uma peça específica
function getMovesForPiece(piece, r, c, board) {
    const moves = [];
    const pieceType = piece.toLowerCase();

    const generate = (promoPiece = null) => {
        // Gera o objeto de movimento, incluindo promoção se houver
        return (toRow, toCol) => {
            const move = { piece, from: { row: r, col: c }, to: { row: toRow, col: toCol } };
            if (promoPiece) move.promotion = promoPiece;

            // A validação final de segurança continua essencial
            if (isLegalMove(piece, r, c, toRow, toCol, board, move)) {
                moves.push(move);
            }
        };
    };

    // Lógica de geração específica por peça
    if (pieceType === 'p') {
        const dir = (piece === 'P') ? -1 : 1;
        const startRow = (piece === 'P') ? 6 : 1;
        const promotionRow = (piece === 'P') ? 0 : 7;
        const promotions = (piece === 'P') ? ['Q', 'R', 'B', 'N'] : ['q', 'r', 'b', 'n'];

        // Avanço de uma casa
        if (board[r + dir] && board[r + dir][c] === undefined) {
            if (r + dir === promotionRow) promotions.forEach(p => generate(p)(r + dir, c));
            else generate()(r + dir, c);
        }
        // Avanço duplo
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
                if (board[cr][cc] !== undefined) break; // Para peças deslizantes, pare se encontrar outra peça
                if (!isSliding) break; // Para o rei, só anda uma casa
                cr += dir[0];
                cc += dir[1];
            }
        });
        // Lógica de Roque para o Rei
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
    
    // -----------------------------------------------------------------
    // NOTA SOBRE BISPOS:
    // Anteriormente, havia uma lógica que forçava o bispo da dama a
    // movimentar-se cedo.  Agora, a lógica de desenvolvimento dos
    // bispos foi alterada para que eles só se movam depois que os
    // cavalos (b8 e g8) saírem das casas iniciais.  Além da heurística
    // implementada em findBestMoveMinimax(), oferecemos aqui uma
    // possibilidade de mover automaticamente um bispo logo após o
    // movimento de cada cavalo ou quando ambos os cavalos já se
    // desenvolveram.  Essa função verifica se um cavalo saiu e o
    // respectivo bispo ainda está na casa inicial; se sim, escolhe um
    // lance de bispo para c5, b4, f5 ou g4 (nessa ordem de prioridade),
    // e executa o lance imediatamente.
    {
        // Antes havia uma lógica que forçava um bispo a sair logo após
        // os cavalos se moverem.  Essa abordagem era demasiadamente
        // rígida e por vezes deixava peças penduradas ou ignorava
        // outros fatores estratégicos.  Agora, toda a lógica de
        // desenvolvimento dos bispos está integrada na avaliação e
        // ordenação de lances.  Portanto, não há mais movimentos
        // automáticos de bispo fora da árvore de busca.
    }

    // Se não estiver no livro e nenhuma regra especial se aplicar, a IA "pensa"
    const allMoves = generateAllLegalMoves('black', board);

    if (allMoves.length === 0) {
        console.log("Fim de jogo! A IA não tem movimentos.");
        return;
    }

    let chosenMove;
    let depth; 
    const maxDepth = aiDifficulty; // Usamos o nível de dificuldade como profundidade máxima
    console.log(`IA Nível ${maxDepth} (Alfa-Beta) está jogando...`);

    // Seleciona o movimento conforme o nível de dificuldade.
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
            console.log(`IA Nível 3 (Minimax, profundidade até ${depth}) está jogando...`);
            // Aprofundamento iterativo até a profundidade definida
            for (let currentDepth = 1; currentDepth <= depth; currentDepth++) {
                const bestMoveForDepth = findBestMoveMinimax(board, currentDepth);
                if (bestMoveForDepth) {
                    chosenMove = bestMoveForDepth;
                }
                console.log(`Profundidade ${currentDepth} concluída. Melhor lance até agora:`, chosenMove);
            }
            break;
        case 4:
            depth = 4;
            console.log(`IA Nível 4 (Alfa-Beta, profundidade até ${depth}) está jogando...`);
            // Aprofundamento iterativo até a profundidade definida
            for (let currentDepth = 1; currentDepth <= depth; currentDepth++) {
                const bestMoveForDepth = findBestMoveMinimax(board, currentDepth);
                if (bestMoveForDepth) {
                    chosenMove = bestMoveForDepth;
                }
                console.log(`Profundidade ${currentDepth} concluída. Melhor lance até agora:`, chosenMove);
            }
            break;
        default:
            chosenMove = findRandomMove(allMoves);
    }

    console.log("IA escolheu o movimento:", chosenMove);

    if (chosenMove) {
        const { piece, from, to } = chosenMove;
        const capturedPiece = board[to.row][to.col]; // Guarde a peça antes de sobrescrevê-la
        // ... (código que executa o movimento) ...

        // ***** NOVO: ATUALIZA FLAGS SE A TORRE FOR CAPTURADA *****
        if (capturedPiece === 'R') { // A IA (preta) capturou uma torre branca
            if (to.row === 7 && to.col === 0) whiteRookMovedLeft = true;// [cite: 732]
            if (to.row === 7 && to.col === 7) whiteRookMovedRight = true;// [cite: 732]
        }
        // ***** FIM DA ATUALIZAÇÃO *****
        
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
        
        if (isCheckmate(opponentColor, board)) {
            return;
        }
        announceCheck(opponentColor);
    } else {
        console.error("A IA não conseguiu escolher um movimento!");
    }
}


// Em ia.js, substitua sua função evaluateBoard por esta

const pieceValues = {
    'p': 100, 'n': 320, 'b': 330, 'r': 500, 'q': 900, 'k': 20000,
    'P': -100, 'N': -320, 'B': -330, 'R': -500, 'Q': -900, 'K': -20000
};



// Em IA.js

// ===================================================================
// ==           BLOCO DE AVALIAÇÃO ESTRATÉGICA AVANÇADA             ==
// ===================================================================

// Tabela de posição para o Rei no FINAL do jogo (Rei ativo)
const kingPSTEndgame = [
    [-50,-40,-30,-20,-20,-30,-40,-50], [-30,-20,-10,  0,  0,-10,-20,-30],
    [-30,-10, 20, 30, 30, 20,-10,-30], [-30,-10, 30, 40, 40, 30,-10,-30],
    [-30,-10, 30, 40, 40, 30,-10,-30], [-30,-10, 20, 30, 30, 20,-10,-30],
    [-30,-30,  0,  0,  0,  0,-30,-30], [-50,-30,-30,-30,-30,-30,-30,-50]
];

/**
 * FUNÇÃO AUXILIAR PRINCIPAL
 * Gera um mapa de ataque para um jogador, mostrando todas as casas que ele ataca.
 * Retorna um Map onde a chave é "linha,coluna" e o valor é o número de atacantes.
 */
function generateAttackMap(board, color) {
    const attackMap = new Map();
    const allMoves = generateAllLegalMoves(color, board);

    for (const move of allMoves) {
        // Ignoramos movimentos de avanço de peão, pois eles não "atacam" a casa vazia.
        const pieceType = move.piece.toLowerCase();
        if (pieceType === 'p' && move.to.col === move.from.col) {
            continue;
        }

        const key = `${move.to.row},${move.to.col}`;
        attackMap.set(key, (attackMap.get(key) || 0) + 1);
    }
    return attackMap;
}


/**
 * O CÉREBRO FINAL DA IA
 * Esta função avalia a posição com base em múltiplos fatores estratégicos.
 */
function evaluateBoard(board) {
    let totalScore = 0;
    const gamePhase = getGamePhase(board);

    // Gera os mapas de ataque uma única vez para serem usados por várias heurísticas
    const whiteAttackMap = generateAttackMap(board, 'white');
    const blackAttackMap = generateAttackMap(board, 'black');

    // --- AVALIAÇÃO BASE (MATERIAL + POSIÇÃO ESTÁTICA) ---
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

    // --- HEURÍSTICAS DE ATAQUE E ESTRATÉGIA ---
    const whiteKingPos = findKing('white', board);
    const blackKingPos = findKing('black', board);

    if (whiteKingPos) {
        // 1. ATAQUE AO "ANEL DO REI" BRANCO (COORDENAÇÃO)
        // A IA (pretas) ganha pontos por atacar as casas ao redor do rei branco.
        const whiteKingRing = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
        for(const offset of whiteKingRing) {
            const key = `${whiteKingPos.row + offset[0]},${whiteKingPos.col + offset[1]}`;
            if (blackAttackMap.has(key)) {
                // Bônus por cada peça atacando o anel. Bônus maior para 2+ peças (ataque coordenado).
                totalScore -= blackAttackMap.get(key) * 15;
            }
        }
    }
    
    if (blackKingPos) {
        // 2. SEGURANÇA DO PRÓPRIO REI (defesa)
        // A IA (pretas) perde pontos se seu próprio rei estiver vulnerável.
        const blackKingRing = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
        for(const offset of blackKingRing) {
            const key = `${blackKingPos.row + offset[0]},${blackKingPos.col + offset[1]}`;
            if (whiteAttackMap.has(key)) {
                totalScore += whiteAttackMap.get(key) * 15;
            }
        }
    }

    // 3. BÔNUS PARA PEÇAS MENORES ATIVAS (DESENVOLVIMENTO)
    // Recompensa cavalos e bispos que controlam o centro ou estão em posições ativas.
    // Esta é uma forma mais inteligente de incentivar o desenvolvimento.
    for(const [key, value] of blackAttackMap.entries()){
        const [row, col] = key.split(',').map(Number);
        if(row >= 2 && row <= 5 && col >= 2 && col <= 5){ // Se a peça ataca o centro expandido
            totalScore -= value * 5; // Bônus para a IA
        }
    }
     for(const [key, value] of whiteAttackMap.entries()){
        const [row, col] = key.split(',').map(Number);
        if(row >= 2 && row <= 5 && col >= 2 && col <= 5){ // Se a peça ataca o centro expandido
            totalScore += value * 5; // Penalidade para a IA
        }
    }
    
    // Bônus de roque continua importante
    if (blackHasCastled) totalScore -= 50;

    // -------------------------------------------------------------------
    // HEURÍSTICA ALTERNATIVA: MOBILIDADE E PENALIZAÇÃO PARA BISPOS
    //
    // Em vez de conceder apenas pontos fixos aos bispos desenvolvidos,
    // avaliamos dinamicamente quantos lances legais cada bispo possui
    // (mobilidade). Quanto mais mobilidade, melhor para o lado. Isso
    // incentiva a IA a libertar diagonais com peões (d6/e6/c6/g6) e a
    // deslocar os bispos para casas ativas. Além disso, se um bispo
    // permanece na casa inicial depois de alguns lances (ply > 4),
    // aplicamos uma penalização para desencorajar a inércia.
    try {
        const bishopMobilityWeight = 15;
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = board[row][col];
                if (!piece) continue;
                const lower = piece.toLowerCase();
                if (lower === 'b') {
                    // Calcula número de lances legais para este bispo
                    let moves = [];
                    try {
                        moves = getMovesForPiece(piece, row, col, board) || [];
                    } catch (e) {
                        moves = [];
                    }
                    let weight = bishopMobilityWeight;
                    if (typeof ply !== 'undefined' && ply < 20) weight *= 2; // maior peso na abertura
                    if (piece === piece.toLowerCase()) {
                        // Bispo preto: maior mobilidade reduz o score (melhor para pretas)
                        totalScore -= weight * moves.length;
                        // Penalização se estiver na casa inicial e alguns lances já passaram
                        if (row === 0 && typeof ply !== 'undefined' && ply > 4 && ply < 30) {
                            totalScore += 40;
                        }
                    } else {
                        // Bispo branco: maior mobilidade aumenta o score (pior para pretas)
                        totalScore += weight * moves.length;
                        if (row === 7 && typeof ply !== 'undefined' && ply > 4 && ply < 30) {
                            totalScore -= 40;
                        }
                    }
                }
            }
        }
    } catch (e) {
        // Falha silenciosa: heurística de mobilidade não aplicada
    }

    // ==============================================================
    // NOVAS HEURÍSTICAS: SEGURANÇA, DESENVOLVIMENTO E ATIVIDADE
    //
    // Estas heurísticas integram no cálculo de avaliação fatores de
    // desenvolvimento e segurança, sem mover peças fora da árvore de
    // busca.  Procuram incentivar que bispos saiam de casas iniciais
    // após os cavalos, penalizar peças penduradas, valorizar o roque
    // e castigar movimentos de rei prematuros.

    try {
        // Calcula mapas de ataque (novamente) para esta posição
        let wAtk, bAtk;
        try {
            wAtk = generateAttackMap(board, 'white');
        } catch (e) {
            wAtk = new Map();
        }
        try {
            bAtk = generateAttackMap(board, 'black');
        } catch (e) {
            bAtk = new Map();
        }

        // 1. Penaliza peças pretas penduradas (atacadas e sem defesa) e dá bônus por brancas penduradas.
        // A penalização é proporcional ao valor da peça, multiplicada por 1.5 para enfatizar a segurança.
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = board[r][c];
                if (!p) continue;
                const isBlackPiece = p === p.toLowerCase();
                const key = `${r},${c}`;
                const val = Math.abs(pieceValues[p]) || 0;
                if (isBlackPiece) {
                    // Peça preta atacada por branca e sem defesa preta -> penaliza
                    if (wAtk.has(key) && !bAtk.has(key)) {
                        totalScore += val * 1.5;
                    }
                } else {
                    // Peça branca atacada por preta e sem defesa branca -> bônus para pretas
                    if (bAtk.has(key) && !wAtk.has(key)) {
                        totalScore -= val * 1.5;
                    }
                }
            }
        }

        // 2. Avaliação de desenvolvimento dos bispos
        // Detecta se os cavalos saíram das casas iniciais
        const knightLeftMoved  = board[0][1] !== 'n';
        const knightRightMoved = board[0][6] !== 'n';
        const bothKnightsMoved = knightLeftMoved && knightRightMoved;
        // Penaliza bispos pretos ainda nas casas iniciais após ambos os cavalos moverem ou após alguns lances
        if (typeof ply !== 'undefined') {
            // A penalização aumenta para encorajar a saída dos bispos
            if (board[0][2] === 'b' && ((bothKnightsMoved) || ply > 8)) {
                totalScore += 120;
            }
            if (board[0][5] === 'b' && ((bothKnightsMoved) || ply > 8)) {
                totalScore += 120;
            }
        }
        // Bônus para bispos pretos em casas ativas (c5, b4, f5, g4)
        // Estas casas atacam cavalo ou roque das brancas; reforçamos o bônus.
        const activeBishopSquares = [
            { r: 3, c: 2 }, // c5
            { r: 4, c: 1 }, // b4
            { r: 3, c: 5 }, // f5
            { r: 4, c: 6 }  // g4
        ];
        for (const sq of activeBishopSquares) {
            const pieceAt = board[sq.r][sq.c];
            if (pieceAt && pieceAt === 'b') {
                totalScore -= 150;
            }
            if (pieceAt && pieceAt === 'B') {
                totalScore += 150;
            }
        }

        // 3. Penalização para rooks e rainha em posição passiva na abertura
        // Se após 10 meios‑lances as torres pretas continuam nas casas iniciais,
        // penalizamos fortemente, pois elas precisam se conectar e apoiar o centro.
        if (typeof ply !== 'undefined' && ply > 10) {
            const rookLeft  = board[0][0] === 'r';
            const rookRight = board[0][7] === 'r';
            if (rookLeft && rookRight) {
                totalScore += 100;
            } else if (rookLeft || rookRight) {
                totalScore += 40;
            }
        }

        // 5. Controle de peões centrais
        // Peões centrais (d e e) que avançam ajudam a abrir linhas e controlar o centro.
        // Para pretas: bonus quando peão preto está avançado no centro; para brancas, penalização correspondente.
        const centralSquares = [
            { r: 2, c: 3 }, { r: 3, c: 3 }, { r: 4, c: 3 },
            { r: 2, c: 4 }, { r: 3, c: 4 }, { r: 4, c: 4 }
        ];
        for (const sq of centralSquares) {
            const p = board[sq.r][sq.c];
            if (!p) continue;
            if (p === 'p') {
                // Peão preto no centro -> melhora posição
                totalScore -= 15;
            } else if (p === 'P') {
                // Peão branco no centro -> piora posição
                totalScore += 15;
            }
        }

        // 4. Penalização para movimentos precoces de rei e bônus de roque
        const kingBlackPos = findKing('black', board);
        if (kingBlackPos) {
            // Penaliza qualquer deslocamento do rei preto antes do roque
            if (!blackHasCastled) {
                // Se o rei não está na coluna e (4), adiciona penalização mais forte
                if (kingBlackPos.col !== 4) {
                    totalScore += 300;
                }
            } else {
                // Rei castled recebe bônus por segurança
                totalScore -= 100;
            }
        }

    } catch (e) {
        // Falha silenciosa nas novas heurísticas
    }

    return totalScore;
}



// Em IA.js

function findBestMoveMinimax(board, depth) {
    let bestScore = -Infinity;
    let bestMoves = [];
    let allMoves = generateAllLegalMoves('black', board);
    allMoves = orderMoves(allMoves, board, depth);

    const gamePhase = getGamePhase(board);

    // --- CÉREBRO DE ABERTURA: LÓGICA DE OBJETIVOS PRIORITÁRIOS ---
    if (gamePhase === 'opening') {
        const openingScores = new Map();

        for (const move of allMoves) {
            let score = 0;
            const pieceType = move.piece.toLowerCase();
            
            // PRIORIDADE MÁXIMA: ROQUE
            // Castling provides king safety and connects rooks; incentivamos fortemente.
            if (pieceType === 'k' && Math.abs(move.to.col - move.from.col) === 2) {
                score += 300;
            }
            // PRIORIDADE 2: DESENVOLVER CAVALOS PARA CASAS NATURAIS (c6, f6)
            else if (pieceType === 'n' && (move.from.row === 0) && (move.to.row === 2 && (move.to.col === 2 || move.to.col === 5))) {
                score += 180;
            }
            // PRIORIDADE 3: MOVER PEÕES CENTRAIS 'e' ou 'd'
            else if (pieceType === 'p' && (move.from.col === 4 || move.from.col === 3)) {
                // Reforçamos o valor de avançar os peões centrais para
                // abrir linhas para os bispos e controlar o centro.
                score += 180;
            }
            // Removemos o incentivo para peões de colunas 'c' ou 'g'. Esses
            // avanços laterais tendiam a abrir flancos prematuramente e
            // deslocar a prioridade do centro.  Agora, focamos apenas
            // nos peões centrais e no desenvolvimento de peças menores.
            // PRIORIDADE 4: DESENVOLVER BISPOS APÓS OS CAVALOS
            else if (pieceType === 'b' && move.from.row === 0) {
                // Os bispos só devem se movimentar depois de ambos os cavalos saírem.
                const knightLeftMoved  = board[0][1] !== 'n';
                const knightRightMoved = board[0][6] !== 'n';
                if (!(knightLeftMoved && knightRightMoved)) {
                    // Pelo menos um cavalo ainda na base -> grande penalização para mover bispo
                    score -= 600;
                } else {
                    // Cavaleiros desenvolvidos: encorajamos a saída do bispo
                    score += 200;
                    // Bônus adicional para casas agressivas (b4, c5, f5, g4)
                    if ((move.to.row === 4 && move.to.col === 1) || // b4
                        (move.to.row === 3 && move.to.col === 2) || // c5
                        (move.to.row === 3 && move.to.col === 5) || // f5
                        (move.to.row === 4 && move.to.col === 6)) { // g4
                        score += 80;
                    }
                }
            }

            // PENALIDADES FORTES PARA LANCES RUINS NA ABERTURA
            // Mover a rainha cedo é extremamente indesejável.
            if (pieceType === 'q' && ply < 20) score -= 500;
            // Mover a torre antes de rocar e de abrir o centro é fortemente desaconselhado.
            if (pieceType === 'r' && !blackHasCastled) score -= 300;

            // Penalidade por regredir uma peça desenvolvida
            // Manter um leve desincentivo para evitar voltar sem necessidade, porém
            // permitir recuo quando for a única defesa.  Reduzimos o valor.
            if ((pieceType === 'n' || pieceType === 'b') && move.to.row === 0) {
                score -= 100;
            }
            
            openingScores.set(move, score);
        }

        // Agora, usamos o cálculo tático do minimax apenas como um DESEMPATE
        for (const [move, openingScore] of openingScores.entries()) {
            const tempBoard = deepCopyBoard(board);
            tempBoard[move.to.row][move.to.col] = move.piece; // Promoção não acontece na abertura
            tempBoard[move.from.row][move.from.col] = undefined;
            
            const tacticalScore = minimax(tempBoard, depth - 1, -Infinity, Infinity, false, []);
            const finalScore = openingScore + (tacticalScore / 10); // Reduzimos o peso da tática

            if (finalScore > bestScore) {
                bestScore = finalScore;
                bestMoves = [move];
            } else if (finalScore === bestScore) {
                bestMoves.push(move);
            }
        }
    } else {
        // --- CÉREBRO DE MEIO-JOGO E FINAL (LÓGICA ANTERIOR) ---
        for (const move of allMoves) {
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

    // Lógica final para escolher o movimento
    if (bestMoves.length > 0) {
        return bestMoves[Math.floor(Math.random() * bestMoves.length)];
    }
    return findRandomMove(allMoves);
}



function minimax(board, depth, alpha, beta, isMaximizingPlayer, hashLine = []) {
    const hash = computeHash(board);
    const color = isMaximizingPlayer ? 'black' : 'white';

    // VERIFICAÇÃO ANTI-REPETIÇÃO
    const reps = countRepetitionsInLine(hash, hashLine);
    if (reps >= 2) { // Se já vimos esta posição 2 vezes na simulação... [cite: 649]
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
       // Em vez de parar, iniciamos uma busca mais limitada apenas por capturas
        return quiescence(board, alpha, beta, isMaximizingPlayer)
    }

    // ***** NOVO: EXTENSÃO EM XEQUE *****
    const kingPos = findKing(color, board);
    if (kingPos && isKingUnderAttack(kingPos.row, kingPos.col, board[kingPos.row][kingPos.col], board)) {
        depth++; // Se estamos em xeque, pensamos um nível a mais de profundidade.
    }
    // ***** FIM DA EXTENSÃO *****

    if (depth === 0) {
        return quiescence(board, alpha, beta, isMaximizingPlayer);
    }

    if (isMaximizingPlayer) {
        let maxScore = -Infinity;
        for (const move of allMoves) {
            const tempBoard = deepCopyBoard(board);
            tempBoard[move.to.row][move.to.col] = move.piece;
            tempBoard[move.from.row][move.from.col] = undefined;
            const nextLine = [...hashLine, hash]; // Cria a nova linha de histórico
            const score = minimax(tempBoard, depth - 1, alpha, beta, false, nextLine);
            maxScore = Math.max(maxScore, score);
            alpha = Math.max(alpha, score);
            if (beta <= alpha) {
                // Se este lance causou uma poda e não é uma captura
                if (!isCaptureMove(move, board)) {
                    // Salva o killer move
                    killerMoves[depth][1] = killerMoves[depth][0];
                    killerMoves[depth][0] = move;
                    // Atualiza a tabela de histórico: o movimento que causou a poda recebe um bônus
                    const keyHist = `${move.from.row}${move.from.col}${move.to.row}${move.to.col}`;
                    historyTable[keyHist] = (historyTable[keyHist] || 0) + depth * depth;
                }
                break; // Poda!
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
            const nextLine =[...hashLine, hash];
            const score = minimax(tempBoard, depth - 1, alpha, beta, true, nextLine);
            minScore = Math.min(minScore, score);
            beta = Math.min(beta, score);
            if (beta <= alpha) {
                // Se este lance causou uma poda e não é uma captura
                if (!isCaptureMove(move, board)) {
                    // Salva o killer move
                    killerMoves[depth][1] = killerMoves[depth][0];
                    killerMoves[depth][0] = move;
                    // Atualiza a tabela de histórico
                    const keyHist = `${move.from.row}${move.from.col}${move.to.row}${move.to.col}`;
                    historyTable[keyHist] = (historyTable[keyHist] || 0) + depth * depth;
                }
                break; // Poda!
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

// Em IA.js

function isCaptureMove(move, board) {
    return board[move.to.row][move.to.col] !== undefined; // Uma captura mira uma casa ocupada
}

function quiescence(board, alpha, beta, isMaximizingPlayer) {
    let standPat = evaluateBoard(board); // Avaliação estática da posição atual [cite: 675]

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
    captureMoves = orderMoves(captureMoves, board, 0); // Ordena as capturas para máxima eficiência

    for (const move of captureMoves) {
        const temp = deepCopyBoard(board);
        temp[move.to.row][move.to.col] = move.promotion ? move.promotion : move.piece;
        temp[move.from.row][move.from.col] = undefined;

        // Chama a si mesma, não o minimax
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

/**
 * Seleciona um movimento forçado de desenvolvimento de bispo no início do jogo.
 *
 * Esta função verifica se os bispos pretos ainda estão nas casas iniciais (c8
 * e f8). Se estiverem, gera todos os movimentos legais que retiram o
 * bispo da linha de origem e escolhe aquele que resulta na melhor
 * avaliação (mais vantajosa para as pretas).  O objectivo é assegurar
 * que pelo menos um bispo é desenvolvido nos primeiros lances, mesmo
 * que a avaliação estática não veja um ganho imediato.
 *
 * @param {Array<Array<string>>} currentBoard - O tabuleiro atual.
 * @returns {object|null} Um objeto de movimento no formato { piece, from, to } ou null se nenhum movimento for encontrado.
 */
function chooseForcedBishopMove(currentBoard) {
    try {
        // Coordenadas das casas iniciais dos bispos pretos
        const initialBishopSquares = [];
        if (currentBoard[0][2] === 'b') initialBishopSquares.push({ row: 0, col: 2 });
        if (currentBoard[0][5] === 'b') initialBishopSquares.push({ row: 0, col: 5 });
        const candidateMoves = [];
        for (const pos of initialBishopSquares) {
            const piece = currentBoard[pos.row][pos.col];
            // Gera todos os lances legais para este bispo
            let moves;
            try {
                moves = getMovesForPiece(piece, pos.row, pos.col, currentBoard) || [];
            } catch (e) {
                moves = [];
            }
            // Filtra movimentos que realmente retiram o bispo da linha 0
            for (const mv of moves) {
                if (mv.to.row > 0) {
                    candidateMoves.push(mv);
                }
            }
        }
        if (candidateMoves.length === 0) return null;

        // Avalia cada movimento em um tabuleiro temporário
        let bestMove = null;
        let bestScore = Infinity;
        for (const mv of candidateMoves) {
            const temp = deepCopyBoard(currentBoard);
            // Aplica o movimento
            temp[mv.to.row][mv.to.col] = mv.promotion ? mv.promotion : mv.piece;
            temp[mv.from.row][mv.from.col] = undefined;
            // Avalia a posição resultante
            let score;
            try {
                score = evaluateBoard(temp);
            } catch (e) {
                score = 0;
            }
            // Para a IA (pretas), scores menores (mais negativos) são melhores
            if (score < bestScore) {
                bestScore = score;
                bestMove = mv;
            }
        }
        return bestMove;
    } catch (e) {
        return null;
    }
}

/**
 * Escolhe um lance forçado para o bispo em c8 (ala da dama) no início
 * do jogo.  Esta função é usada para garantir que o bispo da ala da
 * dama não permaneça bloqueado indefinidamente.  Apenas considera o
 * bispo em c8 (0,2) e avalia lances que realmente desenvolvem a
 * peça.  Para priorizar casas ativas, adiciona um pequeno bônus se o
 * bispo se dirige a c5 (3,2) ou f5 (3,5), que são casas típicas de
 * desenvolvimento agressivo.  Retorna o lance que produz a melhor
 * avaliação (mais vantajosa para as pretas).
 *
 * @param {Array<Array<string>>} currentBoard - O tabuleiro atual.
 * @returns {object|null} Um objeto de movimento ou null se nenhum lance for encontrado.
 */
function chooseForcedC8BishopMove(currentBoard) {
    try {
        // Verifica se há um bispo em c8
        if (currentBoard[0][2] !== 'b') return null;
        const initialPos = { row: 0, col: 2 };
        const piece = 'b';
        // Gera todos os lances legais para este bispo
        let moves;
        try {
            moves = getMovesForPiece(piece, initialPos.row, initialPos.col, currentBoard) || [];
        } catch (e) {
            moves = [];
        }
        // Filtra movimentos que realmente retiram o bispo da linha 0
        const candidateMoves = moves.filter(mv => mv.to.row > 0);
        if (candidateMoves.length === 0) return null;
        // Avalia cada movimento em um tabuleiro temporário
        let bestMove = null;
        let bestScore = Infinity;
        for (const mv of candidateMoves) {
            const temp = deepCopyBoard(currentBoard);
            // Aplica o movimento
            temp[mv.to.row][mv.to.col] = mv.promotion ? mv.promotion : mv.piece;
            temp[mv.from.row][mv.from.col] = undefined;
            // Avalia a posição resultante
            let score;
            try {
                score = evaluateBoard(temp);
            } catch (e) {
                score = 0;
            }
            // Adiciona um bônus se o bispo vai para c5 (3,2) ou f5 (3,5)
            if ((mv.to.row === 3 && mv.to.col === 2) || (mv.to.row === 3 && mv.to.col === 5)) {
                score -= 50; // valor negativo é melhor para as pretas
            }
            // Para a IA (pretas), scores menores (mais negativos) são melhores
            if (score < bestScore) {
                bestScore = score;
                bestMove = mv;
            }
        }
        return bestMove;
    } catch (e) {
        return null;
    }
}

/**
 * Escolhe um movimento forçado de bispo imediatamente após o
 * desenvolvimento dos cavalos.  Se um cavalo preto sair da casa
 * inicial (b8 ou g8) e o bispo correspondente ainda estiver na
 * casa de origem, tenta mover esse bispo para uma casa de
 * desenvolvimento agressiva (c5, b4, f5 ou g4).  A lógica prioriza
 * as casas nessa ordem e ignora o minimax.
 * Se ambos os cavalos já se moveram e um dos bispos ainda estiver
 * na casa inicial, também tentaremos movê‑lo.  Caso nenhum lance
 * válido seja encontrado, retorna null.
 *
 * @param {Array<Array<string>>} currentBoard - O tabuleiro atual.
 * @returns {object|null} Movimento de bispo {piece, from, to} ou null.
 */
function chooseBishopAfterKnights(currentBoard) {
    try {
        // Identifica se os cavalos em b8 e g8 se moveram
        const leftKnightMoved  = currentBoard[0][1] !== 'n';
        const rightKnightMoved = currentBoard[0][6] !== 'n';
        // Lista de bispos ainda nas casas iniciais
        const bishops = [];
        if (currentBoard[0][2] === 'b') bishops.push({ row: 0, col: 2 });
        if (currentBoard[0][5] === 'b') bishops.push({ row: 0, col: 5 });
        // Determina qual bispo deve se mover
        let bishopPos = null;
        // Se o cavalo esquerdo se moveu e o bispo da dama ainda está em c8
        if (leftKnightMoved && currentBoard[0][2] === 'b') {
            bishopPos = { row: 0, col: 2 };
        }
        // Se o cavalo direito se moveu e o bispo da ala do rei ainda está em f8
        if (rightKnightMoved && currentBoard[0][5] === 'b') {
            // Se já escolhemos o bispo da dama, ignoramos o da ala do rei
            if (!bishopPos) bishopPos = { row: 0, col: 5 };
        }
        // Se ambos os cavalos se moveram mas ainda não escolhemos um bispo
        if (!bishopPos && leftKnightMoved && rightKnightMoved) {
            if (currentBoard[0][2] === 'b') bishopPos = { row: 0, col: 2 };
            else if (currentBoard[0][5] === 'b') bishopPos = { row: 0, col: 5 };
        }
        if (!bishopPos) return null;
        const piece = currentBoard[bishopPos.row][bishopPos.col];
        // Definição das casas de destino desejadas. Cada bispo tem diagonais
        // diferentes. Para obedecer ao pedido do utilizador, priorizamos
        // as casas que atacam diretamente os cavalos brancos em b4 ou g4 (cravadas),
        // e secundariamente as casas agressivas c5 ou f5.  Por isso a
        // ordem de preferência é diferente para cada bispo:
        //  - Bispo em f8 (coluna 5): primeiro b4 (4,1), depois c5 (3,2)
        //  - Bispo em c8 (coluna 2): primeiro g4 (4,6), depois f5 (3,5)
        let targets;
        if (bishopPos.col === 5) {
            // bispo da ala do rei (f8)
            targets = [
                { row: 4, col: 1 }, // b4 (ataca cavalo branco em c3/d4)
                { row: 3, col: 2 }  // c5 (ataca cavalo branco em d4)
            ];
        } else {
            // bispo da ala da dama (c8)
            targets = [
                { row: 4, col: 6 }, // g4 (ataca cavalo branco em f3)
                { row: 3, col: 5 }  // f5 (ataca a diagonal do roque branco)
            ];
        }
        // Tenta mover o bispo para uma das casas alvo.  Se não for
        // possível devido a peças no caminho, procuramos abrir a
        // diagonal movendo o peão bloqueador.  Após abrir, o
        // bispo poderá se mover na próxima chamada.
        // Primeiro, calcula a avaliação atual da posição.  Usaremos
        // esta referência para evitar jogar o bispo se isso piorar
        // significativamente a posição.
        let currentScore;
        try {
            currentScore = evaluateBoard(currentBoard);
        } catch (e) {
            currentScore = 0;
        }
        // Gera mapa de ataque das brancas para evitar mover o bispo para casas atacadas
        let whiteAttackMap;
        try {
            whiteAttackMap = generateAttackMap(currentBoard, 'white');
        } catch (e) {
            whiteAttackMap = new Map();
        }
        // Avalia todos os movimentos possíveis do bispo, escolhendo o que não deixa peças penduradas
        // e não piora a avaliação.  Vamos preferir o primeiro movimento em 'targets' que seja seguro.
        for (const tgt of targets) {
            if (!isPathClearForBishop(currentBoard, bishopPos, tgt)) {
                continue;
            }
            const destKey = `${tgt.row},${tgt.col}`;
            // Casa não atacada por brancas?
            if (whiteAttackMap.has(destKey)) {
                continue;
            }
            const destPiece = currentBoard[tgt.row][tgt.col];
            // Não capturar peça preta (minúscula); apenas casas vazias ou brancas
            if (destPiece !== undefined && !/[A-Z]/.test(destPiece)) {
                continue;
            }
            // Simula o lance
            const temp = deepCopyBoard(currentBoard);
            temp[tgt.row][tgt.col] = piece;
            temp[bishopPos.row][bishopPos.col] = undefined;
            // Gera mapas de ataque para as duas cores no tabuleiro simulado
            let whiteAtk, blackAtk;
            try {
                whiteAtk = generateAttackMap(temp, 'white');
            } catch (e) {
                whiteAtk = new Map();
            }
            try {
                blackAtk = generateAttackMap(temp, 'black');
            } catch (e) {
                blackAtk = new Map();
            }
            // Verifica se alguma peça preta ficará pendurada (atacada por branco e não defendida por preto)
            let hanging = false;
            for (let r = 0; r < 8 && !hanging; r++) {
                for (let c = 0; c < 8 && !hanging; c++) {
                    const p = temp[r][c];
                    if (!p || p !== p.toLowerCase()) continue; // considera apenas peças pretas
                    const key = `${r},${c}`;
                    if (whiteAtk.has(key)) {
                        // Peça atacada; verifica se há defesa preta
                        if (!blackAtk.has(key)) {
                            // Peça pendurada
                            hanging = true;
                        }
                    }
                }
            }
            if (hanging) {
                continue; // não escolhemos um lance que deixa qualquer peça pendurada
            }
            // Calcula avaliação para garantir que não perdemos muito
            let score;
            try {
                score = evaluateBoard(temp);
            } catch (e) {
                score = currentScore;
            }
            // Aceitamos se a avaliação não piora significativamente (<= +50)
            if (score <= currentScore + 50) {
                return {
                    piece: piece,
                    from: { row: bishopPos.row, col: bishopPos.col },
                    to: { row: tgt.row, col: tgt.col }
                };
            }
        }
        // Caso contrário, tentamos abrir a diagonal movendo o peão que bloqueia.
        // Ainda assim, evitamos deixar peças penduradas após mover o peão.
        if (bishopPos.col === 2) {
            // Bispo da dama em c8 -> peão d7 em (1,3)
            if (currentBoard[1][3] === 'p' && currentBoard[2][3] === undefined) {
                // Simula movimento do peão
                const temp = deepCopyBoard(currentBoard);
                temp[2][3] = 'p';
                temp[1][3] = undefined;
                let whiteAtk, blackAtk;
                try {
                    whiteAtk = generateAttackMap(temp, 'white');
                } catch (e) {
                    whiteAtk = new Map();
                }
                try {
                    blackAtk = generateAttackMap(temp, 'black');
                } catch (e) {
                    blackAtk = new Map();
                }
                // Se nenhuma peça preta ficar pendurada após mover o peão, aceitamos
                let hangingPawn = false;
                for (let r = 0; r < 8 && !hangingPawn; r++) {
                    for (let c = 0; c < 8 && !hangingPawn; c++) {
                        const p = temp[r][c];
                        if (!p || p !== p.toLowerCase()) continue;
                        const key = `${r},${c}`;
                        if (whiteAtk.has(key) && !blackAtk.has(key)) {
                            hangingPawn = true;
                        }
                    }
                }
                if (!hangingPawn) {
                    return {
                        piece: 'p',
                        from: { row: 1, col: 3 },
                        to: { row: 2, col: 3 }
                    };
                }
            }
        }
        if (bishopPos.col === 5) {
            // Bispo da ala do rei em f8 -> peão e7 em (1,4)
            if (currentBoard[1][4] === 'p' && currentBoard[2][4] === undefined) {
                const temp = deepCopyBoard(currentBoard);
                temp[2][4] = 'p';
                temp[1][4] = undefined;
                let whiteAtk, blackAtk;
                try {
                    whiteAtk = generateAttackMap(temp, 'white');
                } catch (e) {
                    whiteAtk = new Map();
                }
                try {
                    blackAtk = generateAttackMap(temp, 'black');
                } catch (e) {
                    blackAtk = new Map();
                }
                let hangingPawn = false;
                for (let r = 0; r < 8 && !hangingPawn; r++) {
                    for (let c = 0; c < 8 && !hangingPawn; c++) {
                        const p = temp[r][c];
                        if (!p || p !== p.toLowerCase()) continue;
                        const key = `${r},${c}`;
                        if (whiteAtk.has(key) && !blackAtk.has(key)) {
                            hangingPawn = true;
                        }
                    }
                }
                if (!hangingPawn) {
                    return {
                        piece: 'p',
                        from: { row: 1, col: 4 },
                        to: { row: 2, col: 4 }
                    };
                }
            }
        }
        return null;
    } catch (e) {
        return null;
    }
}

/**
 * Verifica se o caminho diagonal entre uma origem e um destino está
 * completamente livre (sem peças) para o movimento do bispo.  Não
 * verifica a legalidade completa (como deixar o rei em xeque), apenas
 * se a diagonal está desobstruída.
 *
 * @param {Array<Array<string>>} boardState - O tabuleiro a ser avaliado.
 * @param {{row:number,col:number}} from - A posição inicial do bispo.
 * @param {{row:number,col:number}} to - A posição de destino.
 * @returns {boolean} true se o caminho estiver livre, false caso contrário.
 */
function isPathClearForBishop(boardState, from, to) {
    // O bispo move em diagonais, então a diferença de linhas e colunas deve ser igual em módulo
    const dRow = to.row - from.row;
    const dCol = to.col - from.col;
    if (Math.abs(dRow) !== Math.abs(dCol)) return false;
    const stepRow = dRow > 0 ? 1 : -1;
    const stepCol = dCol > 0 ? 1 : -1;
    let r = from.row + stepRow;
    let c = from.col + stepCol;
    while (r !== to.row && c !== to.col) {
        if (boardState[r][c] !== undefined) return false;
        r += stepRow;
        c += stepCol;
    }
    return true;
}