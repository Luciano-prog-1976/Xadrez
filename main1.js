// DefiniAAo do tabuleiro (usando representaAAo FEN para facilitar)
const initialBoardFEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";

// Array que representa o tabuleiro (8x8) com as peAas em suas posiAAes iniciais
let board = [];

// PosiAAo da peAa selecionada (inicialmente vazia)
let selectedPiece = null;

// VerficaAAo do turno atual
let currentTurn = 'white'; // ou 'black', dependendo de quem comeAa

// VariAveis para promoAAo de peAo
let promotionPending = false;
let promotionSquare = null; // {row: nAmero, col: nAmero} ou null

// VariAvel para captura en passant
let enPassantTarget = null;

let aiMoveTimeout = null;
let hintHighlights = [];
let undoInProgress = false;
let redoInProgress = false;

// dificuldade da IA
let aiDifficulty = 1; // NAvel padrAo A 1
if (typeof window !== 'undefined') {
    window.aiDifficulty = aiDifficulty;
}

// variAveis de roque
let whiteHasCastled = false;
let blackHasCastled = false;

function scheduleAIMove() {
    if (aiMoveTimeout) {
        clearTimeout(aiMoveTimeout);
    }
    aiMoveTimeout = setTimeout(() => {
        aiMoveTimeout = null;
        if (typeof makeComputerMove === 'function') {
            makeComputerMove();
        }
    }, 500);
}

// Adicione este listener para atualizar a dificuldade
document.addEventListener('DOMContentLoaded', () => {
    const difficultyRadios = document.querySelectorAll('input[name="difficulty"]');
    difficultyRadios.forEach(radio => {
        radio.addEventListener('change', (event) => {
            aiDifficulty = parseInt(event.target.value);
            if (typeof window !== 'undefined') {
                window.aiDifficulty = aiDifficulty;
            }
            console.log("NAvel da IA alterado para:", aiDifficulty);
        });
    });

    const undoButton = document.getElementById('undoButton');
    if (undoButton) {
        undoButton.addEventListener('click', undoMove);
    }

    const nextButton = document.getElementById('nextButton');
    if (nextButton) {
        nextButton.addEventListener('click', redoMove);
    }

    const hintButton = document.getElementById('hintButton');
    if (hintButton) {
        hintButton.addEventListener('click', showHints);
    }
});

// FunAAo para mostrar o modal da promoAAo
function showPromotionModal(pieceColor) {
    const modal = document.getElementById('promotion-modal');
    modal.style.display = 'flex';

    // Configurar as opAAes com a cor correta
    const options = document.querySelectorAll('.promotion-option');
    options.forEach(option => {
        const pieceType = option.getAttribute('data-piece');
        const coloredPiece = pieceColor === 'white' ? pieceType : pieceType.toLowerCase();
        option.textContent = getPieceUnicode(coloredPiece);
        option.onclick = () => handlePromotionChoice(coloredPiece);
    });
}

// FunAAo para lidar com a escolha de promoAAo
function handlePromotionChoice(piece) {
    //Aplicar a promoAAo
    if(promotionSquare) {
        board[promotionSquare.row][promotionSquare.col] = piece;
    }
    
    // Fechar o modal
    document.getElementById('promotion-modal').style.display = 'none';
    promotionPending = false;
    promotionSquare = null;

    // Atualizar o tabuleiro
    renderBoard();

    // Continuar o fluxo do jogo
    completeMoveAfterPromotion();
}

// FunAAo para completar o movimento apAs promoAAo
// Em main.js

function completeMoveAfterPromotion() {
    // ESTA FUNAAO AGORA CUIDARA DE TODO O FLUXO APAS A PROMOAAO

    // 1. Alterna o turno para a IA
    currentTurn = 'black';
    // atualiza as variAveis globais para que a IA tenha a visAo correta
    window.currentTurn = currentTurn;
    window.currentBoard = board;
    updateGameMessage("IA (Pretas) estA pensando...");

    // 2. Anuncia se o movimento de promoAAo causou um xeque
    announceCheck();

    // 3. Verifica se o movimento de promoAAo resultou em xeque-mate
    if (isCheckmate(currentTurn, board)) {
        // Se for mate, nAo chama a IA, pois o jogo acabou
        return; 
    }

    // 4. Chama a IA para fazer sua jogada
    scheduleAIMove();
}


function switchTurn() {
    
    if(gameOver) return; // Se o jogo acabou, nAo faz nada.

    if (currentTurn === 'white') {
        currentTurn = 'black';
        // Atualize as variAveis globais usadas pela IA
        window.currentTurn = currentTurn;
        window.currentBoard = board;
        updateGameMessage("IA (Pretas) estA pensando...");
        // Chama a IA apAs atualizaAAo dos estados globais
        scheduleAIMove();
    } else {
        currentTurn = 'white';
        // Atualize as variAveis globais usadas pela IA
        window.currentTurn = currentTurn;
        window.currentBoard = board;
        updateGameMessage("Sua vez (Brancas)");
        if (aiMoveTimeout) {
            clearTimeout(aiMoveTimeout);
            aiMoveTimeout = null;
        }
    }
}


/**
 * Atualiza a variAvel global enPassantTarget com base no Altimo movimento.
 * @param {string} piece - A peAa que se moveu.
 * @param {number} fromRow - A linha de origem.
 * @param {number} toRow - A linha de destino.
 * @param {number} toCol - A coluna de destino.
 */
function updateEnPassantTarget(piece, fromRow, toRow, toCol) {
    if (piece.toUpperCase() === 'P' && Math.abs(fromRow - toRow) === 2) {
        // Se um peAo moveu duas casas, a casa 'alvo' A a que ele pulou.
        enPassantTarget = {
            row: piece === 'P' ? toRow + 1 : toRow - 1,
            col: toCol
        };
    } else {
        // Para qualquer outro movimento, a oportunidade de en passant A perdida.
        enPassantTarget = null;
    }
}
// FunAAo para renderizar o tabuleiro
function renderBoard() {
    const table = document.querySelector('.chessboard');
    table.innerHTML = '';

    for (let i = 0; i < 8; i++) {
        const row = document.createElement('tr');
        for (let j = 0; j < 8; j++) {
            const cell = document.createElement('td');
            // Aplicar classes corretamente
            const baseClass = (i + j) % 2 === 0 ? 'white' : 'black';
            cell.className = baseClass;

            //Para destacar a peAa selecionada
            if (selectedPiece && selectedPiece.row === i && selectedPiece.col === j) {
                cell.classList.add('selected');
            }   
            cell.onclick = () => makeMove(i, j);

            const piece = board[i][j];
            if (piece) {
                cell.textContent = getPieceUnicode(piece);
            }

            row.appendChild(cell);
        }
        table.appendChild(row);
    }
    
    applyHintHighlights();
}

// FunAAo para cancelar a seleAAo de uma peAa
function deselectPiece() {
    selectedPiece = null;
    renderBoard();
    updateGameMessage(`Turno das ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}`);
}

// FunAAo para alterar o formato das peAas para sAmbolos Unicode
function getPieceUnicode(piece) {
    const pieceUnicodeMap = {
        "K": "\u2654",
        "k": "\u265A",
        "Q": "\u2655",
        "q": "\u265B",
        "R": "\u2656",
        "r": "\u265C",
        "B": "\u2657",
        "b": "\u265D",
        "N": "\u2658",
        "n": "\u265E",
        "P": "\u2659",
        "p": "\u265F",
    };
    return pieceUnicodeMap[piece] || "";
}

// VariAveis para o rei
let whiteKingMoved = false;
let blackKingMoved = false;

// VariAveis para as torres (supondo posiAAes iniciais: 
// para brancas: torre esquerda em (7,0) e torre direita em (7,7)
// para pretas: torre esquerda em (0,0) e torre direita em (0,7))
let whiteRookMovedLeft = false;
let whiteRookMovedRight = false;
let blackRookMovedLeft = false;
let blackRookMovedRight = false;

let gameOver = false;

function applyHintHighlights() {
    if (!Array.isArray(hintHighlights) || hintHighlights.length === 0) return;
    const table = document.querySelector('.chessboard');
    if (!table) return;
    const rows = table.querySelectorAll('tr');
    hintHighlights.forEach(move => {
        const sourceRow = rows[move.from.row];
        const targetRow = rows[move.to.row];
        if (sourceRow) {
            const sourceCell = sourceRow.children[move.from.col];
            if (sourceCell) sourceCell.classList.add('hint-source');
        }
        if (targetRow) {
            const targetCell = targetRow.children[move.to.col];
            if (targetCell) targetCell.classList.add('hint-target');
        }
    });
}

function resetHintHighlights() {
    const table = document.querySelector('.chessboard');
    if (table) {
        table.querySelectorAll('.hint-source').forEach(cell => cell.classList.remove('hint-source'));
        table.querySelectorAll('.hint-target').forEach(cell => cell.classList.remove('hint-target'));
    }
    hintHighlights = [];
}
if (typeof window !== 'undefined') {
    window.resetHintHighlights = resetHintHighlights;
}

function collectLegalMoves(color, boardState) {
    const moves = [];
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = boardState[row][col];
            if (!piece) continue;
            const isWhitePiece = piece === piece.toUpperCase();
            if ((color === 'white' && !isWhitePiece) || (color === 'black' && isWhitePiece)) {
                continue;
            }
            for (let targetRow = 0; targetRow < 8; targetRow++) {
                for (let targetCol = 0; targetCol < 8; targetCol++) {
                    if (row === targetRow && col === targetCol) continue;
                    if (isLegalMove(piece, row, col, targetRow, targetCol, boardState)) {
                        moves.push({
                            from: { row, col },
                            to: { row: targetRow, col: targetCol },
                            piece
                        });
                    }
                }
            }
        }
    }
    return moves;
}

function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function showHints() {
    if (gameOver || promotionPending) return;
    resetHintHighlights();

    let suggestions = [];
    const ai = (typeof window !== 'undefined') ? window.SimpleChessAI : null;
    if (ai && typeof ai.suggestMoves === 'function') {
        try {
            suggestions = ai.suggestMoves(currentTurn, { count: 3, board });
        } catch (err) {
            console.error('Falha ao gerar dicas com a IA:', err);
            suggestions = [];
        }
    }

    if (!suggestions || !suggestions.length) {
        const moves = collectLegalMoves(currentTurn, board);
        if (!moves.length) {
            updateGameMessage('Nenhuma dica disponível no momento.');
            return;
        }
        suggestions = shuffleArray(moves).slice(0, Math.min(3, moves.length));
    }

    hintHighlights = suggestions.map(move => ({
        from: { row: move.from.row, col: move.from.col },
        to: { row: move.to.row, col: move.to.col }
    }));
    renderBoard();
    updateGameMessage('Dicas exibidas: casas em verde claro indicam destinos sugeridos.');
}

async function undoMove() {
    if (undoInProgress) return;
    if (!Array.isArray(window.__undoStack) || window.__undoStack.length === 0) {
        updateGameMessage('Nenhum lance para voltar.');
        return;
    }

    undoInProgress = true;
    try {
        resetHintHighlights();
        if (aiMoveTimeout) {
            clearTimeout(aiMoveTimeout);
            aiMoveTimeout = null;
        }

        let snapshot = window.__undoStack.pop();
        if (!snapshot || !Array.isArray(snapshot.board)) {
            updateGameMessage('Não foi possível voltar o lance.');
            return;
        }

        const redoStack = Array.isArray(window.__redoStack) ? window.__redoStack : (window.__redoStack = []);

        if (typeof window.animateUndoSnapshot === 'function') {
            try {
                await window.animateUndoSnapshot(snapshot, { duration: 260, easing: 'ease-in-out' });
            } catch (err) {
                console.error('Falha ao animar volta do lance:', err);
            }
        }
        restoreSnapshotState(snapshot);
        if (snapshot.performedMove) {
            redoStack.push(snapshot);
        }
    } finally {
        undoInProgress = false;
    }
}

async function redoMove() {
    if (undoInProgress || redoInProgress) return;
    const redoStack = Array.isArray(window.__redoStack) ? window.__redoStack : (window.__redoStack = []);
    if (!redoStack.length) {
        updateGameMessage('Nenhum movimento para avançar.');
        return;
    }

    let snapshot = null;
    redoInProgress = true;
    try {
        resetHintHighlights();
        snapshot = redoStack.pop();
        if (!snapshot || !snapshot.performedMove) {
            updateGameMessage('Nenhum movimento registrado para reproduzir.');
            if (snapshot) redoStack.push(snapshot);
            return;
        }
        const move = snapshot.performedMove;
        if (typeof window.animateAndApplyMove !== 'function') {
            updateGameMessage('Animação indisponível para reproduzir o lance.');
            redoStack.push(snapshot);
            return;
        }
        window.__redoPlaying = true;
        try {
            await window.animateAndApplyMove({
                from: { row: move.from.row, col: move.from.col },
                to: { row: move.to.row, col: move.to.col },
                piece: move.piece,
                promotion: move.promotion || null
            }, { actor: move.actor || 'human', duration: 260, easing: 'ease-in-out' });
        } finally {
            window.__redoPlaying = false;
        }
    } catch (err) {
        console.error('Falha ao reproduzir o lance:', err);
        if (snapshot) redoStack.push(snapshot);
        updateGameMessage('Erro ao reproduzir a jogada.');
    } finally {
        redoInProgress = false;
    }
}

function restoreSnapshotState(previous) {
    board = previous.board.map(row => Array.isArray(row) ? row.slice() : new Array(8));
    window.board = board;
    window.currentBoard = board;

    currentTurn = previous.currentTurn || 'white';
    window.currentTurn = currentTurn;

    enPassantTarget = previous.enPassantTarget || null;
    window.enPassantTarget = enPassantTarget;

    promotionPending = !!previous.promotionPending;
    window.promotionPending = promotionPending;
    promotionSquare = previous.promotionSquare ? { ...previous.promotionSquare } : null;
    window.promotionSquare = promotionSquare;

    whiteKingMoved = !!previous.whiteKingMoved;
    blackKingMoved = !!previous.blackKingMoved;
    whiteRookMovedLeft = !!previous.whiteRookMovedLeft;
    whiteRookMovedRight = !!previous.whiteRookMovedRight;
    blackRookMovedLeft = !!previous.blackRookMovedLeft;
    blackRookMovedRight = !!previous.blackRookMovedRight;
    whiteHasCastled = !!previous.whiteHasCastled;
    blackHasCastled = !!previous.blackHasCastled;
    window.whiteKingMoved = whiteKingMoved;
    window.blackKingMoved = blackKingMoved;
    window.whiteRookMovedLeft = whiteRookMovedLeft;
    window.whiteRookMovedRight = whiteRookMovedRight;
    window.blackRookMovedLeft = blackRookMovedLeft;
    window.blackRookMovedRight = blackRookMovedRight;
    window.whiteHasCastled = whiteHasCastled;
    window.blackHasCastled = blackHasCastled;

    moveHistory = Array.isArray(previous.moveHistory) ? previous.moveHistory.slice() : [];
    window.moveHistory = moveHistory;

    ply = typeof previous.ply === 'number' ? previous.ply : 0;
    window.ply = ply;

    gameOver = !!previous.gameOver;
    window.gameOver = gameOver;

    selectedPiece = null;

    renderBoard();
    const modal = document.getElementById('promotion-modal');
    if (modal && !promotionPending) {
        modal.style.display = 'none';
    }
    announceCheck(currentTurn === 'white' ? 'black' : 'white');
}

// ---------------------------------------------------------------
// VariAveis globais de suporte ao histArico de jogo e contagem
// Estes valores serAo usados pela IA e pelos logs.
// moveHistory armazena as jogadas executadas e ply conta meio-lances.
// Ao definir como 'let' no escopo global, essas variAveis ficam
// disponAveis para o restante do projeto, incluindo a IA.
let moveHistory = Array.isArray(typeof window !== 'undefined' ? window.moveHistory : undefined)
  ? window.moveHistory
  : [];
if (typeof window !== 'undefined') {
    window.moveHistory = moveHistory;
}
// ---------------------------------------------------------------
let ply = typeof window !== 'undefined' && typeof window.ply === 'number' ? window.ply : 0;
if (typeof window !== 'undefined') {
    window.ply = ply;
}

// FunAAo para fazer um movimento

function makeMove(row, col) {
    if (typeof window !== 'undefined') {
        if (typeof window.currentTurn === 'string') {
            currentTurn = window.currentTurn;
        }
        if (Array.isArray(window.moveHistory) && window.moveHistory !== moveHistory) {
            moveHistory = window.moveHistory;
        }
    }

    if (gameOver || promotionPending) return; // nenhum movimento A permitido
     
    ply++; // variAvel ply (meio lance) implementada para contagem de lances
    if (typeof window !== 'undefined') {
        window.ply = ply;
    }

    // Se jA tem uma peAa selecionada
    if (selectedPiece !== null) {
        const { row: fromRow, col: fromCol } = selectedPiece;
        const piece = board[fromRow][fromCol];

        // Se clicou na mesma peAa novamente: desseleciona
        if (fromRow === row && fromCol === col) {
            selectedPiece = null;
            updateGameMessage(`Turno das ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}`);
            renderBoard();
            return;
        }
        
        // Verifica se clicou em outra peAa do mesmo jogador
        const clickedPiece = board[row][col];
        if (clickedPiece !== undefined) {
            const isWhitePiece = clickedPiece === clickedPiece.toUpperCase();
            const isPlayerTurnWhite = currentTurn === 'white';
            
            if ((isWhitePiece && isPlayerTurnWhite) || (!isWhitePiece && !isPlayerTurnWhite)) {
                // Desseleciona a peAa atual e seleciona a nova
                selectedPiece = { row, col };
                renderBoard();
                return;
            }
        }
        
        // Tenta fazer o movimento
        if (isLegalMove(piece, fromRow, fromCol, row, col, board)) {
            const originalDestinationPiece = board[row][col]; // Guarde a peAa que estava lA
            board[row][col] = piece;
            board[fromRow][fromCol] = undefined;
            const capturedPiece = originalDestinationPiece; // A peAa capturada

            // ***** NOVO: ATUALIZA FLAGS SE A TORRE FOR CAPTURADA *****
            if (capturedPiece === 'R') {
                if (row === 7 && col === 0) whiteRookMovedLeft = true; //[cite: 732]
                if (row === 7 && col === 7) whiteRookMovedRight = true; //[cite: 732]
            }
            // ***** FIM DA ATUALIZAAAO *****

            // Verificar captura en passant

            if(piece.toUpperCase() === 'P' && enPassantTarget && row === enPassantTarget.row && col === enPassantTarget.col) {
                //Determinar direAAo do ataque
                const captureRow = piece === 'P' ? row + 1: row - 1;
                board[captureRow][col] = undefined;
            }

            updateEnPassantTarget(piece, fromRow, row, col);
              
            // Se a peAa movida for o rei, marque que ele se moveu  
            if (piece.toUpperCase() === 'K') {
                if (piece === 'K') {//rei branco
                    whiteKingMoved = true;
                } else { // rei preto = 'k'
                    blackKingMoved = true;
                }
            }

            if (piece.toUpperCase() === 'R') {
                if (fromRow === 7 && fromCol === 0) whiteRookMovedLeft = true;
                if (fromRow === 7 && fromCol === 7) whiteRookMovedRight = true;
                if (fromRow === 0 && fromCol === 0) blackRookMovedLeft = true;
                if (fromRow === 0 && fromCol === 7) blackRookMovedRight = true;
            }

            // Se for um movimento de roque (o rei se move duas casas na horizontal)
            if (piece.toUpperCase() === 'K' && Math.abs(col - fromCol) === 2) {
                // Roque curto: o rei se move para a direita (col destino maior que a origem)
                if (piece === 'K') {
                    whiteHasCastled = true;
                } else {
                     blackHasCastled = true;
                    }

                if (col > fromCol) {
                    // A torre na extrema direita (geralmente na coluna 7) deve ir para a casa imediatamente A esquerda do novo rei
                    board[fromRow][fromCol + 1] = board[fromRow][7];
                    board[fromRow][7] = undefined;

                    //Marcar a torre da direita como tendo se movido
                    if (piece === 'K') {
                        whiteRookMovedRight = true;
                    } else {
                        blackRookMovedRight = true;
                    }
                } else { // Roque longo: o rei se move para a esquerda
                    // A torre na extrema esquerda (geralmente na coluna 0) deve ir para a casa imediatamente A direita do novo rei
                    board[fromRow][fromCol - 1] = board[fromRow][0];
                    board[fromRow][0] = undefined;

                    //Marcar a torre da esquerda como tendo se movido
                    if (piece === 'K') {
                        whiteRookMovedLeft = true;
                    } else {
                        blackRookMovedLeft = true;
                    }
                }
            }

            const moveString = `${String.fromCharCode(97 + fromCol)}${8 - fromRow}${String.fromCharCode(97 + col)}${8 - row}`;
            moveHistory.push(moveString);
            if (typeof window !== 'undefined') {
                window.moveHistory = moveHistory;
            }
            console.log(`Brancas jogaram: ${moveString}`);
            console.log(`Historico completo: ${moveHistory.join(', ')}`);
           

            // Remove a seleAAo da peAa
            selectedPiece = null;

            renderBoard();

            // Verificar se A promoAAo de peAo
        if ((piece === 'P' && row === 0) || (piece === 'p' && row === 7)) {
            promotionPending = true;
            promotionSquare = {row, col};
            showPromotionModal(piece === 'P' ? 'white' : 'black');
            return; // Pausar o fluxo atA a escolha da promoAAo
        }
            const opponentColor = currentTurn === 'white' ? 'black' : 'white';
           
            if(isCheckmate(opponentColor, board)){ // Verifica se foi xeque-mate
                return; // Encerra o jogo
            }
            announceCheck(opponentColor); // Anuncia xeque para o oponente
            
            switchTurn(); 
            
        } else {
            console.log("Movimento invAlido para a peAa selecionada.");
            // MantAm a peAa selecionada para tentar outro movimento
        }
    } 
    // Se nAo tem peAa selecionada
    else {
        // Verifica se a cAlula clicada tem uma peAa do jogador atual
        const piece = board[row][col];
        if (piece !== undefined) {
            const isWhitePiece = piece === piece.toUpperCase();
            const isPlayerTurnWhite = currentTurn === 'white';
            
            if ((isWhitePiece && isPlayerTurnWhite) || (!isWhitePiece && !isPlayerTurnWhite)) {
                // Verifica se o rei estA em xeque e se o jogador estA tentando mover outra peAa
                const kingInCheck = isKingInCheck(currentTurn, board);
                if(kingInCheck && piece.toUpperCase() !=='K') {
                    // Se o rei estA em xeque, sA pode mover o rei ou bloquear o xeque
                    // A verificaAAo exata serA feita em isLegalMove, mas podemos alertar
                    console.log("Rei em xeque! VocA deve mover o rei ou bloquear o ataque.")
                }
                selectedPiece = { row, col };
                renderBoard(); // Renderiza novamente para destacar a peAa selecionada
            } else {
                console.log("NAo A o seu turno!");
            }
        }
    }
}

function findKing(color, boardState) { // Adiciona boardState
//  console.log("Procurando rei", color);
//  console.table(boardState);

    const target = color === 'white' ? 'K' : 'k';
    for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
            if (boardState[i][j] === target){ 
             //  console.log(`Rei ${color} encontrado em [${i},${j}]`)
             return { row: i, col: j };
            }
        }
    }
    console.error("Rei nAo encontrado para cor", color);
    return null;
}

function isKingInCheck(color, boardState) {
    const kingPos = findKing(color, boardState);
    if (!kingPos) return false;
    return isKingUnderAttack(kingPos.row, kingPos.col, boardState[kingPos.row][kingPos.col], boardState);
}
// FunAAo para atualizar mensagens do jogo
function updateGameMessage(message, type = '') {
    const messageElement = document.getElementById('game-messages');
    messageElement.textContent = message;
    messageElement.className = ''; // Limpa classes anteriores
    
    if (type) {
        messageElement.classList.add(`message-${type}`);
    }
}

// FunAAo para verificar e anunciar xeque
function announceCheck(color) {
    if(gameOver) return //Se o jogo acabou, nAo faz nada;
    const opponentColor = currentTurn; // Quem acabou de jogar pode ter colocado o rei adversArio em xeque
    const kingPos = findKing(opponentColor, board);
    
    if (kingPos && isKingUnderAttack(kingPos.row, kingPos.col, board[kingPos.row][kingPos.col], board)) {
        const message = opponentColor === 'white' ? 
            "Rei Branco em Xeque!" : "Rei Preto em Xeque!";
        updateGameMessage(message, 'check');
        return true;
    }
    // Mensagem noraml se nAo for xeque
    updateGameMessage(`Turno das ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}`);
    return false;
}


//FunAAo para verificar se peAa A adversAria

function adversario(peca,destino){
 //  if(((/[A-Z]/.test(peca))&(/[a-z]/.test(destino)))||((/[a-z]/.test(peca))&(/[A-Z]/.test(destino)))){
 //    return true;
 //desta forma a funAAo retorna true ou false, ao invAs de true ou undefined
 return ((/[A-Z]/.test(peca))&&(/[a-z]/.test(destino)))||((/[a-z]/.test(peca))&&(/[A-Z]/.test(destino)))
   
}


function isMoveSafe(piece, fromRow, fromCol, toRow, toCol, boardState, move = {}) {
    // ESTA FUNAAO AGORA OPERA NO 'boardState' RECEBIDO, NAO NO 'board' GLOBAL

    // Salva estado original
    const originalDestination = boardState[toRow][toCol];
    // Se for uma promoAAo, a peAa que aparece no tabuleiro A a peAa promovida!
    const pieceToMove = move.promotion ? move.promotion : piece;

    // Executa movimento temporArio NO TABULEIRO RECEBIDO
    boardState[toRow][toCol] = piece;
    boardState[fromRow][fromCol] = undefined;

    // Encontra o rei da mesma cor NO TABULEIRO RECEBIDO
    const kingColor = piece === piece.toUpperCase() ? 'white' : 'black';
    const kingPos = findKing(kingColor, boardState); // <-- Passa o tabuleiro para findKing

    let isSafe = true;
    // CRATICO: Se o rei nAo for encontrado (foi capturado na simulaAAo), o lance A ILEGAL.
    if (!kingPos) {
        isSafe = false;
    } else {
        isSafe = !isKingUnderAttack(kingPos.row, kingPos.col, boardState[kingPos.row][kingPos.col], boardState);
    }

    // Restaura estado original NO TABULEIRO RECEBIDO
    boardState[fromRow][fromCol] = piece;
    boardState[toRow][toCol] = originalDestination;

    return isSafe;
}

// FunAAo para inicializar o tabuleiro com as peAas em suas posiAAes iniciais
function initBoard() {
    const rows = initialBoardFEN.split('/');
    for (let i = 0; i < 8; i++) {
        board.push([]);
        let colIndex = 0;
        for (let j = 0; j < rows[i].length; j++) {
            const char = rows[i].charAt(j);
            if (parseInt(char)) {
                colIndex += parseInt(char);
            } else {
                board[i][colIndex] = char;
                colIndex++;
            }
        }
    }
    // Exponha o tabuleiro e o turno atual globalmente para a IA
    // Ao atribuir no objeto window, garantimos que a IA consiga
    // acessar essas informaAAes mesmo que 'board' e 'currentTurn' nAo
    // sejam variAveis globais na janela (por serem declaradas com let).
    window.currentBoard = board;
    window.currentTurn = currentTurn;
    // opcionalmente expAe o tabuleiro com outro nome para depuraAAo
    window.board = board;

    // Renderiza o tabuleiro inicial e mostra mensagem padrAo
    renderBoard();
    updateGameMessage("Jogo iniciado. Turno das Brancas.");
}


function isLegalMove(piece, fromRow, fromCol, toRow, toCol, boardState, move ={}) {
    // Verifica primeiro as regras bAsicas da peAa
    let basicMoveValid = false;

    switch(piece.toUpperCase()){
        case 'P':
            // A nova chamada nAo precisa mais dos parAmetros 'isCapture' ou 'enPassantTarget'
            basicMoveValid = isLegalPawnMove(piece, fromRow, fromCol, toRow, toCol, boardState); 
            break;

        case 'R':        
            basicMoveValid = isLegalRookMove(piece, fromRow, fromCol, toRow, toCol, boardState);
            break;
        case 'B':
            basicMoveValid = isLegalBishopMove(piece,fromRow,fromCol,toRow,toCol, boardState);
            break;
        case 'N':
            basicMoveValid = isLegalKnightMove(piece,fromRow,fromCol,toRow,toCol, boardState);
            break;
        case 'Q':
            basicMoveValid = isLegalQueenMove(piece,fromRow,fromCol,toRow,toCol, boardState);
            break;            
        case 'K':
            basicMoveValid = isLegalKingMove(piece,fromRow,fromCol,toRow,toCol, boardState);
            break;
        default:
            basicMoveValid = false;  
    }

    // Se o movimento bAsico nAo A vAlido, retorna falso
    if (!basicMoveValid) return false;

    // Verifica se o movimento nAo coloca/continua o prAprio rei em xeque
    return isMoveSafe(piece, fromRow, fromCol, toRow, toCol, boardState, move);
}
// Chama a funAAo de inicializaAAo do tabuleiro quando a pAgina carrega
initBoard();
