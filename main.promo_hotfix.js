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

let aiMoveTimeout = null;
let hintHighlights = [];
let undoInProgress = false;
let redoInProgress = false;

// Rating da IA (define aproximadamente o nível de força)
// O valor inicial corresponde ao rating 1000.  Este valor será
// atualizado quando o usuário escolher outro rating via o seletor de
// dificuldade.  Ao invés de níveis 1–4, o rating define a
// profundidade de busca do motor Stockfish.
let aiRating = 1000;

// Exponha a variável global aiRating para que a IA (Stockfish) possa
// acessá-la e determinar a profundidade de busca.
if (typeof window !== 'undefined') {
    window.aiRating = aiRating;
}

// variáveis de roque
let whiteHasCastled = false;
let blackHasCastled = false;

let __animando = false; // bloqueia clique duplo enquanto anima

function scheduleAIMove() {
    if (aiMoveTimeout) {
        clearTimeout(aiMoveTimeout);
    }
    aiMoveTimeout = setTimeout(() => {
        aiMoveTimeout = null;
        if (typeof makeComputerMove === 'function' && !gameOver) {
            makeComputerMove();
        }
    }, 500);
}

// Adicione este listener para atualizar o rating da IA a partir do
// seletor de dificuldade.  Cada opção do seletor agora representa um
// rating (1000, 1200, etc.).  Quando o usuário escolhe uma
// dificuldade, atualizamos aiRating e sincronizamos com o objeto
// window.  A IA consultará window.aiRating para ajustar a
// profundidade de busca.
document.addEventListener('DOMContentLoaded', () => {
    const difficultyRadios = document.querySelectorAll('input[name="difficulty"]');
    difficultyRadios.forEach(radio => {
        radio.addEventListener('change', (event) => {
            aiRating = parseInt(event.target.value);
            if (typeof window !== 'undefined') {
                window.aiRating = aiRating;
            }
            console.log("Rating da IA alterado para:", aiRating);
        });
    });
    const undoButton = document.getElementById('undoButton');
    if (undoButton) {
        undoButton.addEventListener('click', () => undoMove());
    }

    const nextButton = document.getElementById('nextButton');
    if (nextButton) {
        nextButton.addEventListener('click', () => redoMove());
    }

    const hintButton = document.getElementById('hintButton');
    if (hintButton) {
        hintButton.addEventListener('click', showHints);
    }
});

// Função para mostrar o modal da promoção
function showPromotionModal(color) {
  const modal = document.getElementById('promotion-modal');
  if (!modal) return;
  modal.style.display = 'block';
  modal.classList.add('open', 'is-open', 'show'); // cobre vários estilos

  // (re)instala handlers das opções
  modal.querySelectorAll('.promotion-option').forEach(opt => {
    opt.onclick = () => handlePromotionChoice(opt.dataset.piece);
  });
}

function closePromotionModal() {
  const modal = document.getElementById('promotion-modal');
  if (!modal) return;
  modal.classList.remove('open', 'is-open', 'show');
  modal.style.display = 'none';

  // remove handlers para evitar handlers duplicados em futuras promoções
  modal.querySelectorAll('.promotion-option').forEach(opt => { opt.onclick = null; });
}


// Função para lidar com a escolha de promoção
function handlePromotionChoice(chosen) {
  // 1) pega a casa salva quando o peão chegou na última fileira
  const sq = (typeof window.promotionSquare !== 'undefined' && window.promotionSquare)
           ? window.promotionSquare
           : (typeof promotionSquare !== 'undefined' ? promotionSquare : null);
  if (!sq) return;

  const isWhite = (window.currentTurn === 'white');

  // 2) define a peça final na casa de promoção
  const piece = isWhite ? String(chosen).toUpperCase() : String(chosen).toLowerCase();
  if (window.board) {
    window.board[sq.row][sq.col] = piece;
  }

  // 3) *** ATUALIZA O HISTÓRICO UCI COM O SUFIXO DE PROMOÇÃO ***
  // UCI usa sempre a letra MINÚSCULA da peça promovida (q/r/b/n), para ambos os lados
  const promoSuffix = String(chosen).toLowerCase(); // 'q','r','b','n'
  if (Array.isArray(window.moveHistory) && window.moveHistory.length > 0) {
    const lastIdx = window.moveHistory.length - 1;
    let last = window.moveHistory[lastIdx];
    // Se a última jogada foi gravada como 'a7a8' (4 chars), completa com o sufixo
    if (typeof last === 'string' && last.length === 4) {
      window.moveHistory[lastIdx] = last + promoSuffix;
    }
  }

  // 4) fecha modal e limpa flags
  if (typeof window.closePromotionModal === 'function') window.closePromotionModal();
  try { promotionPending = false; } catch(e){}
  try { promotionSquare = null; } catch(e){}
  try { window.promotionPending = false; } catch(e){}
  try { window.promotionSquare = null; } catch(e){}
  try { if (typeof writePromoPending === 'function') writePromoPending(false); } catch(e){}
  try { if (typeof writePromoSquare === 'function') writePromoSquare(null); } catch(e){}

  // 5) redesenha e segue o jogo normalmente
  if (typeof window.renderBoard === 'function') window.renderBoard();
  const opp = isWhite ? 'black' : 'white';
  if (typeof window.isCheckmate === 'function' && window.isCheckmate(opp, window.board)) return;
  if (typeof window.announceCheck === 'function') window.announceCheck(opp);
  if (typeof window.switchTurn === 'function') window.switchTurn();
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
    scheduleAIMove();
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
        scheduleAIMove();
    } else {
        currentTurn = 'white';
        // Atualize as variáveis globais usadas pela IA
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
 * Atualiza a variável global enPassantTarget com base no último movimento.
 * @param {string} piece - A peça que se moveu.
 * @param {number} fromRow - A linha de origem.
 * @param {number} toRow - A linha de destino.
 * @param {number} toCol - A coluna de destino.
 */
function updateEnPassantTarget(piece, fromRow, toRow, toCol) {
  if (!piece) { // proteção
    enPassantTarget = null;
    try { window.enPassantTarget = null; } catch {}
    return;
  }
  const isPawn = String(piece).toUpperCase() === 'P';
  if (isPawn && Math.abs(fromRow - toRow) === 2) {
    const v = { row: (piece === 'P' ? toRow + 1 : toRow - 1), col: toCol };
    enPassantTarget = v;
    try { window.enPassantTarget = v; } catch {}
  } else {
    enPassantTarget = null;
    try { window.enPassantTarget = null; } catch {}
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
            cell.onclick = async () => { await makeMove(i, j); };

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

function parseUciMove(uci) {
    if (!uci || uci.length < 4) return null;
    const fromCol = uci.charCodeAt(0) - 97;
    const fromRow = 8 - parseInt(uci[1], 10);
    const toCol = uci.charCodeAt(2) - 97;
    const toRow = 8 - parseInt(uci[3], 10);
    if ([fromCol, fromRow, toCol, toRow].some(v => Number.isNaN(v) || v < 0 || v > 7)) return null;
    return {
        from: { row: fromRow, col: fromCol },
        to: { row: toRow, col: toCol }
    };
}

function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// ---------------------------------------------------------------
// Variáveis globais de suporte ao histórico de jogo e contagem
// Estes valores serão usados pela IA e pelos logs.
// moveHistory armazena as jogadas executadas e ply conta meio-lances.
// Ao definir como 'let' no escopo global, essas variáveis ficam
// disponíveis para o restante do projeto, incluindo a IA.
//
// moveHistory e ply são variáveis globais que rastreiam o histórico de
// jogadas (em notação UCI) e o número de meios‑lances (ply).
// Algumas versões do código comentaram essas declarações, o que
// causava erros quando a IA tentava acessar `moveHistory` ou `ply`.
// Definimos as variáveis aqui no escopo global para que sejam
// acessíveis por outras partes do jogo (por exemplo, IA baseada em
// Stockfish) e inicializamos com valores padrão.
let moveHistory = [];
let ply = 0;

// Exponha estas variáveis no objeto `window` para uso da IA.  Se
// estas propriedades já existirem no window, elas serão mantidas.
if (typeof window !== 'undefined') {
    if (!('moveHistory' in window)) {
        window.moveHistory = moveHistory;
    }
    if (!('ply' in window)) {
        window.ply = ply;
    }
}
// ---------------------------------------------------------------

// Função para fazer um movimento

// --- init seguro das flags (uma vez no boot)
['whiteKingMoved','blackKingMoved',
 'whiteRookMovedLeft','whiteRookMovedRight',
 'blackRookMovedLeft','blackRookMovedRight'
].forEach(k => { if (typeof window[k] === 'undefined') window[k] = false; });

// --- helper: marca flags conforme o lance efetuado
function setCastleFlagsOnMove(piece, fromRow, fromCol, toRow, toCol, capturedPiece) {
  // Rei moveu (vale para sempre)
  if (piece === 'K') window.whiteKingMoved = true;
  if (piece === 'k') window.blackKingMoved = true;

  // Torre moveu pela primeira vez a partir das casas originais
  if (piece === 'R') {
    if (fromRow === 7 && fromCol === 0) window.whiteRookMovedLeft  = true; // a1
    if (fromRow === 7 && fromCol === 7) window.whiteRookMovedRight = true; // h1
  }
  if (piece === 'r') {
    if (fromRow === 0 && fromCol === 0) window.blackRookMovedLeft  = true; // a8
    if (fromRow === 0 && fromCol === 7) window.blackRookMovedRight = true; // h8
  }

  // Se o lance foi roque (rei andou 2 colunas), marca o lado da torre usada
  if ((piece === 'K' || piece === 'k') && Math.abs(toCol - fromCol) === 2) {
    if (piece === 'K') {
      if (toCol > fromCol) window.whiteRookMovedRight = true; // roque curto
      else                 window.whiteRookMovedLeft  = true; // roque longo
    } else {
      if (toCol > fromCol) window.blackRookMovedRight = true;
      else                 window.blackRookMovedLeft  = true;
    }
  }

  // Torre capturada na casa original (invalida roque daquele lado)
  if (capturedPiece === 'R') {
    if (toRow === 7 && toCol === 0) window.whiteRookMovedLeft  = true; // a1 capturada
    if (toRow === 7 && toCol === 7) window.whiteRookMovedRight = true; // h1 capturada
  }
  if (capturedPiece === 'r') {
    if (toRow === 0 && toCol === 0) window.blackRookMovedLeft  = true; // a8 capturada
    if (toRow === 0 && toCol === 7) window.blackRookMovedRight = true; // h8 capturada
  }
}

// --- sua função makeMove com as flags atualizadas
async function makeMove(row, col) {
  if (gameOver || promotionPending || window.__animando) return;
  resetHintHighlights();

  if (selectedPiece !== null) {
    const { row: fromRow, col: fromCol } = selectedPiece;
    const piece = board[fromRow][fromCol];

    // deseleciona se clicou na mesma casa
    if (fromRow === row && fromCol === col) {
      selectedPiece = null;
      updateGameMessage(`Turno das ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}`);
      renderBoard();
      return;
    }

    // clicou em outra peça do próprio lado -> troca seleção
    const clickedPiece = board[row][col];
    if (clickedPiece !== undefined) {
      const isWhitePiece = clickedPiece === clickedPiece.toUpperCase();
      const isPlayerTurnWhite = currentTurn === 'white';
      if ((isWhitePiece && isPlayerTurnWhite) || (!isWhitePiece && !isPlayerTurnWhite)) {
        selectedPiece = { row, col };
        renderBoard();
        return;
      }
    }

    // tenta o lance
    if (isLegalMove(piece, fromRow, fromCol, row, col, board)) {
      // guarda a peça de destino ANTES de aplicar (pra detectar captura de torre “do roque”)
      const capturedPiece = board[row][col];

      // ply só em lance válido
      ply++; if (typeof window !== 'undefined') window.ply = ply;

      // já marca as flags aqui (idempotente, não tem problema se a animação também marcar)
      setCastleFlagsOnMove(piece, fromRow, fromCol, row, col, capturedPiece);

      // limpa seleção e anima/aplica o lance
      selectedPiece = null;
      window.__animando = true;
      try {
        await window.animateAndApplyMove(
          { from: { row: fromRow, col: fromCol }, to: { row, col }, piece },
          { actor: 'human', duration: 280, easing: 'ease-in-out' }
        );

        // se abriu modal de promoção, para por aqui (a troca de turno acontece após a escolha)
        if (window.promotionPending) return;

        // log opcional
        try {
          const hist = Array.isArray(window.moveHistory) ? window.moveHistory : moveHistory;
          console.log('Histórico de lances:', hist.join(', '));
        } catch {}

      } finally {
        window.__animando = false;
      }

      // aqui não chama switchTurn() nem render: a animação já fez
      return;
    } else {
      console.log("Movimento inválido para a peça selecionada.");
      return;
    }

  } else {
    // selecionar uma peça do lado correto
    const piece = board[row][col];
    if (piece !== undefined) {
      const isWhitePiece = piece === piece.toUpperCase();
      const isPlayerTurnWhite = currentTurn === 'white';
      if ((isWhitePiece && isPlayerTurnWhite) || (!isWhitePiece && !isPlayerTurnWhite)) {
        const kingInCheck = isKingInCheck(currentTurn, board);
        if (kingInCheck && piece.toUpperCase() !== 'K') {
          console.log("Rei em xeque! Você deve mover o rei ou bloquear o ataque.");
        }
        selectedPiece = { row, col };
        renderBoard();
      } else {
        console.log("Não é o seu turno!");
      }
    }
  }
}

// se usa onclick inline no HTML:
if (typeof window.makeMove !== 'function') window.makeMove = makeMove;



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

async function showHints() {
    if (gameOver || promotionPending || __animando || undoInProgress || redoInProgress) return;
    resetHintHighlights();

    let suggestions = [];
    if (typeof window.getHintMovesFromStockfish === 'function') {
        try {
            const uciMoves = await window.getHintMovesFromStockfish(3);
            if (Array.isArray(uciMoves)) {
                uciMoves.forEach(move => {
                    const parsed = parseUciMove(move);
                    if (parsed) suggestions.push(parsed);
                });
            }
        } catch (err) {
            console.error('Erro ao obter dicas do Stockfish:', err);
        }
    }

    if (!suggestions.length && typeof window.generateAllLegalMoves === 'function') {
        try {
            const fallback = window.generateAllLegalMoves(currentTurn, board) || [];
            const shuffled = shuffleArray(fallback.slice());
            suggestions = shuffled.slice(0, 3).map(move => ({
                from: { row: move.from.row, col: move.from.col },
                to: { row: move.to.row, col: move.to.col }
            }));
        } catch (err) {
            console.error('Erro ao gerar dicas alternativas:', err);
        }
    }

    suggestions = suggestions.filter(Boolean).slice(0, 3);
    if (!suggestions.length) {
        updateGameMessage('Nenhuma dica disponível no momento.');
        return;
    }

    hintHighlights = suggestions;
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

        const snapshot = window.__undoStack.pop();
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
        if (aiMoveTimeout) {
            clearTimeout(aiMoveTimeout);
            aiMoveTimeout = null;
        }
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
// Chama a função de inicialização do tabuleiro quando a página carrega
initBoard();

// ---------------------------------------------------------------------------
// Compatibilidade com a IA e detecção de xeque-mate
//
// Algumas rotinas externas (como rei.js) esperam que exista uma função
// global `generateAllLegalMoves(color, boardState)` para listar todos
// os movimentos legais de uma cor.  Em versões anteriores isso não estava
// disponível, causando erros como "ReferenceError: generateAllLegalMoves
// is not defined".  Se não houver uma implementação global, definimos
// uma função básica que itera por todas as peças do `boardState` e usa
// isLegalMove() para verificar cada destino possível.  A função também
// expõe isLegalMove() no objeto window, caso seja necessária por outros
// módulos.

// Expõe isLegalMove globalmente se ainda não estiver definido.  Isso
// permite que outras partes do código verifiquem a legalidade de um
// movimento sem depender do escopo desta função.
if (typeof window !== 'undefined' && typeof window.isLegalMove === 'undefined') {
    window.isLegalMove = isLegalMove;
}

// Define generateAllLegalMoves somente se ainda não existir.  Esta
// implementação percorre o tabuleiro fornecido (boardState) e gera
// todos os movimentos básicos que não deixam o próprio rei em xeque.
if (typeof window !== 'undefined' && typeof window.generateAllLegalMoves === 'undefined') {
    window.generateAllLegalMoves = function(color, boardState) {
        const moves = [];
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = boardState[r][c];
                if (!piece) continue;
                const pieceColor = piece === piece.toUpperCase() ? 'white' : 'black';
                if (pieceColor !== color) continue;
                for (let rr = 0; rr < 8; rr++) {
                    for (let cc = 0; cc < 8; cc++) {
                        if (r === rr && c === cc) continue;
                        try {
                            if (isLegalMove(piece, r, c, rr, cc, boardState)) {
                                moves.push({ from: { row: r, col: c }, to: { row: rr, col: cc }, piece: piece });
                            }
                        } catch (_) {
                            // ignora erros de verificação; simplesmente não adiciona o movimento
                        }
                    }
                }
            }
        }
        return moves;
    };
}

window.applyMove = async function(move, opts = {}) { 
    return animateAndApplyMove(move, { ...opts });
};
