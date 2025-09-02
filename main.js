// Definição do tabuleiro (usando representação FEN para facilitar)
const initialBoardFEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";

// Array que representa o tabuleiro (8x8) com as peças em suas posições iniciais
let board = [];

// Posição da peça selecionada (inicialmente vazia)
let selectedPiece = null;

// Verficação do turno atual
let currentTurn = 'white'; // ou 'black', dependendo de quem começa

// Variáveis para promoção de peão
let promotionPending = false;
let promotionSquare = null; // {row: número, col: número} ou null

// Variável para captura en passant
let enPassantTarget = null;

// dificuldade da IA
let aiDifficulty = 1; // Nível padrão é 1

// variáveis de roque
let whiteHasCastled = false;
let blackHasCastled = false;

// Adicione este listener para atualizar a dificuldade
document.addEventListener('DOMContentLoaded', () => {
    const difficultyRadios = document.querySelectorAll('input[name="difficulty"]');
    difficultyRadios.forEach(radio => {
        radio.addEventListener('change', (event) => {
            aiDifficulty = parseInt(event.target.value);
            console.log("Nível da IA alterado para:", aiDifficulty);
        });
    });
});

// Para cancelar a jogada
document.getElementById('cancelButton').addEventListener('click', deselectPiece);

// Garantir que o botão só é adicionado após o DOM estar carregado
document.addEventListener('DOMContentLoaded', function() {
    const cancelButton = document.getElementById('cancelButton');
    if (cancelButton) {
        cancelButton.addEventListener('click', deselectPiece);
    }
});

// Função para mostrar o modal da promoção
function showPromotionModal(pieceColor) {
    const modal = document.getElementById('promotion-modal');
    modal.style.display = 'flex';

    // Configurar as opções com a cor correta
    const options = document.querySelectorAll('.promotion-option');
    options.forEach(option => {
        const pieceType = option.getAttribute('data-piece');
        const coloredPiece = pieceColor === 'white' ? pieceType : pieceType.toLowerCase();
        option.textContent = getPieceUnicode(coloredPiece);
        option.onclick = () => handlePromotionChoice(coloredPiece);
    });
}

// Função para lidar com a escolha de promoção
function handlePromotionChoice(piece) {
    //Aplicar a promoção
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

// Função para completar o movimento após promoção
// Em main.js

function completeMoveAfterPromotion() {
    // ESTA FUNÇÃO AGORA CUIDARÁ DE TODO O FLUXO APÓS A PROMOÇÃO

    // 1. Alterna o turno para a IA
    currentTurn = 'black';
    // atualiza as variáveis globais para que a IA tenha a visão correta
    window.currentTurn = currentTurn;
    window.currentBoard = board;
    updateGameMessage("IA (Pretas) está pensando...");

    // 2. Anuncia se o movimento de promoção causou um xeque
    announceCheck();

    // 3. Verifica se o movimento de promoção resultou em xeque-mate
    if (isCheckmate(currentTurn, board)) {
        // Se for mate, não chama a IA, pois o jogo acabou
        return; 
    }

    // 4. Chama a IA para fazer sua jogada
    setTimeout(makeComputerMove, 500);
}


function switchTurn() {
    
    if(gameOver) return; // Se o jogo acabou, não faz nada.

    if (currentTurn === 'white') {
        currentTurn = 'black';
        // Atualize as variáveis globais usadas pela IA
        window.currentTurn = currentTurn;
        window.currentBoard = board;
        updateGameMessage("IA (Pretas) está pensando...");
        // Chama a IA após atualização dos estados globais
        setTimeout(makeComputerMove, 500);
    } else {
        currentTurn = 'white';
        // Atualize as variáveis globais usadas pela IA
        window.currentTurn = currentTurn;
        window.currentBoard = board;
        updateGameMessage("Sua vez (Brancas)");
    }
}


/**
 * Atualiza a variável global enPassantTarget com base no último movimento.
 * @param {string} piece - A peça que se moveu.
 * @param {number} fromRow - A linha de origem.
 * @param {number} toRow - A linha de destino.
 * @param {number} toCol - A coluna de destino.
 */
function updateEnPassantTarget(piece, fromRow, toRow, toCol) {
    if (piece.toUpperCase() === 'P' && Math.abs(fromRow - toRow) === 2) {
        // Se um peão moveu duas casas, a casa 'alvo' é a que ele pulou.
        enPassantTarget = {
            row: piece === 'P' ? toRow + 1 : toRow - 1,
            col: toCol
        };
    } else {
        // Para qualquer outro movimento, a oportunidade de en passant é perdida.
        enPassantTarget = null;
    }
}
// Função para renderizar o tabuleiro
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

            //Para destacar a peça selecionada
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
    
}

// Função para cancelar a seleção de uma peça
function deselectPiece() {
    selectedPiece = null;
    renderBoard();
    updateGameMessage(`Turno das ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}`);
}

// Função para alterar o formato das peças para símbolos Unicode
function getPieceUnicode(piece) {
    const pieceUnicodeMap = {
        "K": "♔",
        "k": "♚",
        "Q": "♕",
        "q": "♛",
        "R": "♖",
        "r": "♜",
        "B": "♗",
        "b": "♝",
        "N": "♘",
        "n": "♞",
        "P": "♙",
        "p": "♟",
    };

    return pieceUnicodeMap[piece] || "";
}
// Variáveis para o rei
let whiteKingMoved = false;
let blackKingMoved = false;

// Variáveis para as torres (supondo posições iniciais: 
// para brancas: torre esquerda em (7,0) e torre direita em (7,7)
// para pretas: torre esquerda em (0,0) e torre direita em (0,7))
let whiteRookMovedLeft = false;
let whiteRookMovedRight = false;
let blackRookMovedLeft = false;
let blackRookMovedRight = false;

let gameOver = false;

// ---------------------------------------------------------------
// Variáveis globais de suporte ao histórico de jogo e contagem
// Estes valores serão usados pela IA e pelos logs.
// moveHistory armazena as jogadas executadas e ply conta meio-lances.
// Ao definir como 'let' no escopo global, essas variáveis ficam
// disponíveis para o restante do projeto, incluindo a IA.
let moveHistory = [];
let ply = 0;
// Deixa moveHistory e ply visíveis para a IA
if (typeof window !== 'undefined') {
    window.moveHistory = moveHistory;
    window.ply = ply;
}
// ---------------------------------------------------------------

// Função para fazer um movimento

function makeMove(row, col) {
    if (gameOver || promotionPending) return; // nenhum movimento é permitido
     
    ply++; // variável ply (meio lance) implementada para contagem de lances

    // Se já tem uma peça selecionada
    if (selectedPiece !== null) {
        const { row: fromRow, col: fromCol } = selectedPiece;
        const piece = board[fromRow][fromCol];

        // Se clicou na mesma peça novamente: desseleciona
        if (fromRow === row && fromCol === col) {
            selectedPiece = null;
            updateGameMessage(`Turno das ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}`);
            renderBoard();
            return;
        }
        
        // Verifica se clicou em outra peça do mesmo jogador
        const clickedPiece = board[row][col];
        if (clickedPiece !== undefined) {
            const isWhitePiece = clickedPiece === clickedPiece.toUpperCase();
            const isPlayerTurnWhite = currentTurn === 'white';
            
            if ((isWhitePiece && isPlayerTurnWhite) || (!isWhitePiece && !isPlayerTurnWhite)) {
                // Desseleciona a peça atual e seleciona a nova
                selectedPiece = { row, col };
                renderBoard();
                return;
            }
        }
        
        // Tenta fazer o movimento
        if (isLegalMove(piece, fromRow, fromCol, row, col, board)) {
            const originalDestinationPiece = board[row][col]; // Guarde a peça que estava lá
            board[row][col] = piece;
            board[fromRow][fromCol] = undefined;
            const capturedPiece = originalDestinationPiece; // A peça capturada

            // ***** NOVO: ATUALIZA FLAGS SE A TORRE FOR CAPTURADA *****
            if (capturedPiece === 'R') {
                if (row === 7 && col === 0) whiteRookMovedLeft = true; //[cite: 732]
                if (row === 7 && col === 7) whiteRookMovedRight = true; //[cite: 732]
            }
            // ***** FIM DA ATUALIZAÇÃO *****

            // Verificar captura en passant

            if(piece.toUpperCase() === 'P' && enPassantTarget && row === enPassantTarget.row && col === enPassantTarget.col) {
                //Determinar direção do ataque
                const captureRow = piece === 'P' ? row + 1: row - 1;
                board[captureRow][col] = undefined;
            }

            updateEnPassantTarget(piece, fromRow, row, col);
              
            // Se a peça movida for o rei, marque que ele se moveu  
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
                    // A torre na extrema direita (geralmente na coluna 7) deve ir para a casa imediatamente à esquerda do novo rei
                    board[fromRow][fromCol + 1] = board[fromRow][7];
                    board[fromRow][7] = undefined;

                    //Marcar a torre da direita como tendo se movido
                    if (piece === 'K') {
                        whiteRookMovedRight = true;
                    } else {
                        blackRookMovedRight = true;
                    }
                } else { // Roque longo: o rei se move para a esquerda
                    // A torre na extrema esquerda (geralmente na coluna 0) deve ir para a casa imediatamente à direita do novo rei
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
           

            // Remove a seleção da peça
            selectedPiece = null;

            renderBoard();

            // Verificar se é promoção de peão
        if ((piece === 'P' && row === 0) || (piece === 'p' && row === 7)) {
            promotionPending = true;
            promotionSquare = {row, col};
            showPromotionModal(piece === 'P' ? 'white' : 'black');
            return; // Pausar o fluxo até a escolha da promoção
        }
            const opponentColor = currentTurn === 'white' ? 'black' : 'white';
           
            if(isCheckmate(opponentColor, board)){ // Verifica se foi xeque-mate
                return; // Encerra o jogo
            }
            announceCheck(opponentColor); // Anuncia xeque para o oponente
            
            switchTurn(); 
            
        } else {
            console.log("Movimento inválido para a peça selecionada.");
            // Mantém a peça selecionada para tentar outro movimento
        }
    } 
    // Se não tem peça selecionada
    else {
        // Verifica se a célula clicada tem uma peça do jogador atual
        const piece = board[row][col];
        if (piece !== undefined) {
            const isWhitePiece = piece === piece.toUpperCase();
            const isPlayerTurnWhite = currentTurn === 'white';
            
            if ((isWhitePiece && isPlayerTurnWhite) || (!isWhitePiece && !isPlayerTurnWhite)) {
                // Verifica se o rei está em xeque e se o jogador está tentando mover outra peça
                const kingInCheck = isKingInCheck(currentTurn, board);
                if(kingInCheck && piece.toUpperCase() !=='K') {
                    // Se o rei está em xeque, só pode mover o rei ou bloquear o xeque
                    // A verificação exata será feita em isLegalMove, mas podemos alertar
                    console.log("Rei em xeque! Você deve mover o rei ou bloquear o ataque.")
                }
                selectedPiece = { row, col };
                renderBoard(); // Renderiza novamente para destacar a peça selecionada
            } else {
                console.log("Não é o seu turno!");
            }
        }
    }
}

function applyMove(move) {
    // Aplica um movimento no tabuleiro interno e actualiza todos os
    // estados necessários (roque, en passant, promoção e contadores).
    if (!move) return;
    const { from, to, piece, promotion } = move;
    // Verifica se o tabuleiro está inicializado
    if (!board || !board[from.row] || !board[to.row]) return;
    // Incrementa o contador de meio‑lances e actualiza global ply
    ply++;
    if (typeof window !== 'undefined') {
        window.ply = ply;
    }
    const movingPiece = piece || board[from.row][from.col];
    const destPiece = board[to.row][to.col];
    // Actualiza flags de captura de torre: se capturar uma torre do adversário
    if (destPiece === 'R') {
        if (to.row === 7 && to.col === 0) whiteRookMovedLeft = true;
        if (to.row === 7 && to.col === 7) whiteRookMovedRight = true;
    } else if (destPiece === 'r') {
        if (to.row === 0 && to.col === 0) blackRookMovedLeft = true;
        if (to.row === 0 && to.col === 7) blackRookMovedRight = true;
    }
    // Move a peça para o destino (considera promoção)
    board[to.row][to.col] = promotion ? promotion : movingPiece;
    board[from.row][from.col] = undefined;
    // Se o lance for um roque (rei move 2 colunas)
    if (movingPiece && movingPiece.toUpperCase() === 'K' && Math.abs(to.col - from.col) === 2) {
        if (movingPiece === 'K') {
            whiteHasCastled = true;
        } else {
            blackHasCastled = true;
        }
        // Roque curto (para direita)
        if (to.col > from.col) {
            board[from.row][from.col + 1] = board[from.row][7];
            board[from.row][7] = undefined;
            if (movingPiece === 'K') {
                whiteRookMovedRight = true;
            } else {
                blackRookMovedRight = true;
            }
        } else {
            // Roque longo (para esquerda)
            board[from.row][from.col - 1] = board[from.row][0];
            board[from.row][0] = undefined;
            if (movingPiece === 'K') {
                whiteRookMovedLeft = true;
            } else {
                blackRookMovedLeft = true;
            }
        }
    }
    // Captura en passant: se um peão se move diagonalmente para uma casa vazia onde existe um alvo de en passant
    if (movingPiece && movingPiece.toUpperCase() === 'P' && enPassantTarget && to.row === enPassantTarget.row && to.col === enPassantTarget.col && destPiece === undefined) {
        const captureRow = movingPiece === 'P' ? to.row + 1 : to.row - 1;
        board[captureRow][to.col] = undefined;
    }
    // Actualiza enPassantTarget
    updateEnPassantTarget(movingPiece, from.row, to.row, to.col);
    // Actualiza flags de rei e torre movidos
    if (movingPiece && movingPiece.toUpperCase() === 'K') {
        if (movingPiece === 'K') whiteKingMoved = true;
        else blackKingMoved = true;
    }
    if (movingPiece && movingPiece.toUpperCase() === 'R') {
        if (from.row === 7 && from.col === 0) whiteRookMovedLeft = true;
        if (from.row === 7 && from.col === 7) whiteRookMovedRight = true;
        if (from.row === 0 && from.col === 0) blackRookMovedLeft = true;
        if (from.row === 0 && from.col === 7) blackRookMovedRight = true;
    }
    // Regista o lance em moveHistory em notação simples (ex.: e2e4)
    const moveStr = `${String.fromCharCode(97 + from.col)}${8 - from.row}${String.fromCharCode(97 + to.col)}${8 - to.row}`;
    moveHistory.push(moveStr);
    // Redesenha o tabuleiro e troca o turno
    renderBoard();
    // Verifica xeque‑mate antes de mudar de turno
    const opponentColor = currentTurn === 'white' ? 'black' : 'white';
    if (isCheckmate(opponentColor, board)) {
        return;
    }
    announceCheck(opponentColor);
    switchTurn();
}

// Disponibiliza applyMove para a IA
if (typeof window !== 'undefined') {
    window.applyMove = applyMove;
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
    console.error("Rei não encontrado para cor", color);
    return null;
}

function isKingInCheck(color, boardState) {
    const kingPos = findKing(color, boardState);
    if (!kingPos) return false;
    return isKingUnderAttack(kingPos.row, kingPos.col, board[kingPos.row][kingPos.col], boardState);
}
// Função para atualizar mensagens do jogo
function updateGameMessage(message, type = '') {
    const messageElement = document.getElementById('game-messages');
    messageElement.textContent = message;
    messageElement.className = ''; // Limpa classes anteriores
    
    if (type) {
        messageElement.classList.add(`message-${type}`);
    }
}

// Função para verificar e anunciar xeque
function announceCheck(color) {
    if(gameOver) return //Se o jogo acabou, não faz nada;
    const opponentColor = currentTurn; // Quem acabou de jogar pode ter colocado o rei adversário em xeque
    const kingPos = findKing(opponentColor, board);
    
    if (kingPos && isKingUnderAttack(kingPos.row, kingPos.col, board[kingPos.row][kingPos.col], board)) {
        const message = opponentColor === 'white' ? 
            "Rei Branco em Xeque!" : "Rei Preto em Xeque!";
        updateGameMessage(message, 'check');
        return true;
    }
    // Mensagem noraml se não for xeque
    updateGameMessage(`Turno das ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}`);
    return false;
}


//Função para verificar se peça é adversária

function adversario(peca,destino){
 //  if(((/[A-Z]/.test(peca))&(/[a-z]/.test(destino)))||((/[a-z]/.test(peca))&(/[A-Z]/.test(destino)))){
 //    return true;
 //desta forma a função retorna true ou false, ao invés de true ou undefined
 return ((/[A-Z]/.test(peca))&&(/[a-z]/.test(destino)))||((/[a-z]/.test(peca))&&(/[A-Z]/.test(destino)))
   
}


function isMoveSafe(piece, fromRow, fromCol, toRow, toCol, boardState, move = {}) {
    // ESTA FUNÇÃO AGORA OPERA NO 'boardState' RECEBIDO, NÃO NO 'board' GLOBAL

    // Salva estado original
    const originalDestination = boardState[toRow][toCol];
    // Se for uma promoção, a peça que aparece no tabuleiro é a peça promovida!
    const pieceToMove = move.promotion ? move.promotion : piece;

    // Executa movimento temporário NO TABULEIRO RECEBIDO
    boardState[toRow][toCol] = piece;
    boardState[fromRow][fromCol] = undefined;

    // Encontra o rei da mesma cor NO TABULEIRO RECEBIDO
    const kingColor = piece === piece.toUpperCase() ? 'white' : 'black';
    const kingPos = findKing(kingColor, boardState); // <-- Passa o tabuleiro para findKing

    let isSafe = true;
    // CRÍTICO: Se o rei não for encontrado (foi capturado na simulação), o lance é ILEGAL.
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

// Função para inicializar o tabuleiro com as peças em suas posições iniciais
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
    // acessar essas informações mesmo que 'board' e 'currentTurn' não
    // sejam variáveis globais na janela (por serem declaradas com let).
    window.currentBoard = board;
    window.currentTurn = currentTurn;
    // opcionalmente expõe o tabuleiro com outro nome para depuração
    window.board = board;

    // Renderiza o tabuleiro inicial e mostra mensagem padrão
    renderBoard();
    updateGameMessage("Jogo iniciado. Turno das Brancas.");
}


function isLegalMove(piece, fromRow, fromCol, toRow, toCol, boardState, move ={}) {
    // Verifica primeiro as regras básicas da peça
    let basicMoveValid = false;

    switch(piece.toUpperCase()){
        case 'P':
            // A nova chamada não precisa mais dos parâmetros 'isCapture' ou 'enPassantTarget'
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

    // Se o movimento básico não é válido, retorna falso
    if (!basicMoveValid) return false;

    // Verifica se o movimento não coloca/continua o próprio rei em xeque
    return isMoveSafe(piece, fromRow, fromCol, toRow, toCol, boardState, move);
}

// HOTFIX: expose a global legal-move generator for rei.js / IA
if (typeof window.generateAllLegalMoves !== 'function') {
  window.generateAllLegalMoves = function(color, boardState) {
    const moves = [];
    const isBlack = (p) => p && p === p.toLowerCase();
    const isWhite = (p) => p && p === p.toUpperCase();

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = boardState[r][c];
        if (!p) continue;
        if (color === 'black' ? !isBlack(p) : !isWhite(p)) continue;

        for (let rr = 0; rr < 8; rr++) {
          for (let cc = 0; cc < 8; cc++) {
            if (r === rr && c === cc) continue;
            if (window.isLegalMove(p, r, c, rr, cc, boardState)) {
              moves.push({ from: { row: r, col: c }, to: { row: rr, col: cc }, piece: p });
            }
          }
        }
      }
    }
    return moves;
  };
}

// Exponha isLegalMove globalmente para que o motor de IA possa utilizá-lo
// quando precisar gerar todos os lances.  Sem isso, a IA não conseguirá
// avaliar legalidade das jogadas e ficará sem opções, resultando em
// movimentos repetitivos ou ausentes.
if (typeof window !== 'undefined') {
    window.isLegalMove = isLegalMove;
}
// Chama a função de inicialização do tabuleiro quando a página carrega
initBoard();

