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
    // Também adiciona o manipulador para o botão de dica
    const hintButton = document.getElementById('hintButton');
    if (hintButton) {
        hintButton.addEventListener('click', showHint);
    }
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
function handlePromotionChoice(chosen /* 'Q','R','B','N' */) {
  const sq = (typeof promotionSquare !== 'undefined' && promotionSquare) ? promotionSquare : window.promotionSquare;
  if (!sq) return;

  const isWhite = currentTurn === 'white';
  const pieceCode = isWhite ? chosen.toUpperCase() : chosen.toLowerCase();

  board[sq.row][sq.col] = pieceCode;       // troca o peão pela peça
  promotionPending = false; window.promotionPending = false;
  promotionSquare  = null;  window.promotionSquare  = null;

  closePromotionModal();
  renderBoard();

  const opp = currentTurn === 'white' ? 'black' : 'white';
  if (isCheckmate(opp, board)) return;
  announceCheck(opp);
  switchTurn();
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

async function makeMove(row, col) {
  if (gameOver || promotionPending || __animando) return; // trava se jogo acabou, em promoção ou animando

  // Se já tem uma peça selecionada
  if (selectedPiece !== null) {
    const { row: fromRow, col: fromCol } = selectedPiece;
    const piece = board[fromRow][fromCol];

    // Clicou na mesma peça: desseleciona
    if (fromRow === row && fromCol === col) {
      selectedPiece = null;
      updateGameMessage(`Turno das ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}`);
      renderBoard();
      return;
    }

    // Clicou em outra peça do mesmo lado: muda seleção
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

    // Tenta o movimento
    if (isLegalMove(piece, fromRow, fromCol, row, col, board)) {
      // ► MOVEMOS O PLY AQUI (só quando há lance de verdade)
      ply++;
      if (typeof window !== 'undefined') window.ply = ply;

      // Limpa seleção antes de animar
      selectedPiece = null;

      // ► ANIMA + APLICA o lance (cuida de captura, en passant, roque, promoção, render e switchTurn)
      __animando = true;
      try {
        await window.animateAndApplyMove(
          { from: { row: fromRow, col: fromCol }, to: { row, col }, piece },
          { duration: 280, easing: 'ease-in-out' }
        );
        // LOG do histórico (mantém o formato que você usava)
        try {
            const hist = Array.isArray(window.moveHistory) ? window.moveHistory : moveHistory;
            console.log('Histórico de lances:', hist.join(', '));
        } catch (_) {}
      } finally {
        __animando = false;
      }
      // Nada mais aqui: animateAndApplyMove já chamou renderBoard(), switchTurn(), etc.
      return;
    } else {
      console.log("Movimento inválido para a peça selecionada.");
      // mantém a seleção para tentar outro lance
    }

  } else {
    // Nenhuma peça selecionada: tenta selecionar uma peça do lado correto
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
        renderBoard(); // destaca seleção
      } else {
        console.log("Não é o seu turno!");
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

/**
 * Mostra dicas de jogadas ao usuário utilizando o motor Stockfish.  
 * Esta função solicita ao motor uma lista dos melhores lances (top 3, por padrão)
 * sem executá-los no tabuleiro.  As dicas são exibidas no elemento
 * #hints no painel de informações.  A função pode ser chamada via o
 * botão "Mostrar dica".
 */
async function showHint() {
    // Garante que a IA esteja inicializada no nível actual
    if (typeof window.getHintMovesFromStockfish !== 'function') {
        console.warn('Função getHintMovesFromStockfish não está disponível.');
        return;
    }
    // Número de dicas a solicitar; podemos ajustar conforme desejado
    const numHints = 3;
    // Exibir mensagem temporária enquanto calcula
    const hintDiv = document.getElementById('hints');
    if (hintDiv) {
        hintDiv.textContent = 'Calculando dicas...';
    }
    try {
        const moves = await window.getHintMovesFromStockfish(numHints);
        if (Array.isArray(moves) && moves.length > 0) {
            // Converte as strings UCI (e2e4) para formato amigável (e2-e4)
            const formatted = moves.map(m => m.slice(0, 2) + '-' + m.slice(2)).join(', ');
            if (hintDiv) {
                hintDiv.textContent = formatted;
            }
        } else {
            if (hintDiv) {
                hintDiv.textContent = 'Nenhuma dica disponível.';
            }
        }
    } catch (e) {
        console.error('Erro ao obter dicas:', e);
        if (hintDiv) {
            hintDiv.textContent = 'Erro ao calcular dicas';
        }
    }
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
        case 'K': {
        // Roque = rei anda exatamente 2 colunas na mesma linha
        if (fromRow === toRow && Math.abs(toCol - fromCol) === 2) {
            basicMoveValid = isLegalCastleMove(piece, fromRow, fromCol, toRow, toCol, boardState);
        } else {
            basicMoveValid = isLegalKingMove(piece, fromRow, fromCol, toRow, toCol, boardState);
        }
        break;
        }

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
