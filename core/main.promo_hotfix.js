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
let reviewSnapshots = [];
let reviewIndex = 0;
let reviewActive = false;
let reviewBaseline = null;
let reviewToggleBlocked = false;
let reviewShowing = false;
let reviewInitial = null;
let reviewMoves = [];
let reviewRetryMode = false;
let reviewLineMoves = [];
let reviewLineIndex = 0;
let reviewShowBaseline = null;
let reviewActionsEnabled = false;
let reviewShowDefaultLabel = true;
let reviewAvailable = false;
let bestPreviewActive = false;
let reviewTimeline = [];
let reviewAnalysisCache = null;
let bestBaseline = null;
let reviewBestMoveCache = new Map();
let reviewBestLineCache = new Map();
let reviewLineExpanded = false;
let reviewRetryBaseline = null;
let reviewRetryAnchorIndex = 0;
let reviewLineForIndex = -1;
let reviewEngineTaskQueue = Promise.resolve();
let reviewAnalysisSession = 0;
let reviewLinePlaybackSnapshot = null;
let analysisRoot = null;
let analysisCurrentNode = null;
let analysisNodeSeq = 0;
let analysisNavigationInProgress = false;
let analysisLastNavigationAt = 0;

// Duração da animação na linha "Melhor" (ms)
const BEST_LINE_ANIMATION_DURATION = 240;
// Duração para rebobinar o lance atual antes da linha "Melhor" (ms)
const BEST_LINE_REWIND_DURATION = 220;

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

let humanColor = 'white';
let aiColor = 'black';
let localMode = false;
let analysisMode = false;
let localBoardFlipped = false;
if (typeof window !== 'undefined') {
    window.humanColor = humanColor;
    window.aiColor = aiColor;
    window.localMode = localMode;
    window.analysisMode = analysisMode;
    window.localBoardFlipped = localBoardFlipped;
}

function setGameMode(mode) {
    analysisMode = mode === 'analysis';
    localMode = mode === 'local' || analysisMode;
    if (typeof window !== 'undefined') {
        window.localMode = localMode;
        window.analysisMode = analysisMode;
    }
    updateBoardFlipButton();
    updateAnalysisControls();
}

function isBoardFlipped() {
    return localMode ? localBoardFlipped : humanColor === 'black';
}

function updateBoardFlipButton() {
    if (typeof document === 'undefined') return;
    const flipButton = document.getElementById('flipBoardButton');
    if (!flipButton) return;
    flipButton.classList.toggle('hidden', !localMode);
    flipButton.setAttribute('aria-pressed', String(isBoardFlipped()));
    flipButton.title = isBoardFlipped() ? 'Voltar tabuleiro' : 'Inverter tabuleiro';
}

function updateAnalysisControls() {
    if (typeof document === 'undefined') return;
    ['savePgnButton', 'loadPgnButton'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('hidden', !analysisMode);
    });
    const panel = document.getElementById('analysisPanel');
    if (panel) panel.classList.toggle('hidden', !analysisMode);
    if (analysisMode) {
        setReviewPanelVisible(false);
        renderAnalysisMovePanel();
    }
}

// variáveis de roque
let whiteHasCastled = false;
let blackHasCastled = false;

let __animando = false; // bloqueia clique duplo enquanto anima

function scheduleAIMove() {
    if (localMode) return;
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

function updatePlayerColors(newHumanColor) {
    humanColor = newHumanColor === 'black' ? 'black' : 'white';
    aiColor = humanColor === 'white' ? 'black' : 'white';
    if (typeof window !== 'undefined') {
        window.humanColor = humanColor;
        window.aiColor = aiColor;
    }
}

function resetStacks() {
    if (Array.isArray(window.__undoStack)) {
        window.__undoStack.length = 0;
    } else {
        window.__undoStack = [];
    }
    if (Array.isArray(window.__redoStack)) {
        window.__redoStack.length = 0;
    } else {
        window.__redoStack = [];
    }
    window.__redoPlaying = false;
}

function startNewGame(selectedColor = 'white', mode = 'ai') {
    setGameMode(mode);
    if (aiMoveTimeout) {
        clearTimeout(aiMoveTimeout);
        aiMoveTimeout = null;
    }
    hideReviewPrompt();
    reviewActive = false;
    reviewShowing = false;
    reviewMoves = [];
    reviewRetryMode = false;
    reviewAvailable = false;
    bestPreviewActive = false;
    bestBaseline = null;
    reviewTimeline = [];
    reviewAnalysisCache = null;
    reviewBestMoveCache = new Map();
    reviewBestLineCache = new Map();
    reviewAnalysisSession += 1;
    reviewLineExpanded = false;
    reviewLineForIndex = -1;
    reviewRetryBaseline = null;
    reviewRetryAnchorIndex = 0;
    updatePlayerColors(selectedColor);
    localBoardFlipped = localMode && humanColor === 'black';
    if (typeof window !== 'undefined') {
        window.localBoardFlipped = localBoardFlipped;
    }
    updateBoardFlipButton();

    board = [];
    selectedPiece = null;
    currentTurn = 'white';
    promotionPending = false;
    promotionSquare = null;
    enPassantTarget = null;
    whiteHasCastled = false;
    blackHasCastled = false;
    whiteKingMoved = false;
    blackKingMoved = false;
    whiteRookMovedLeft = false;
    whiteRookMovedRight = false;
    blackRookMovedLeft = false;
    blackRookMovedRight = false;
    gameOver = false;
    undoInProgress = false;
    redoInProgress = false;
    window.__animando = false;

    moveHistory = [];
    ply = 0;
    if (typeof window !== 'undefined') {
        window.moveHistory = moveHistory;
        window.ply = ply;
        window.gameOver = gameOver;
        window.promotionPending = promotionPending;
        window.promotionSquare = promotionSquare;
        window.enPassantTarget = enPassantTarget;
        window.whiteHasCastled = whiteHasCastled;
        window.blackHasCastled = blackHasCastled;
        window.whiteKingMoved = whiteKingMoved;
        window.blackKingMoved = blackKingMoved;
        window.whiteRookMovedLeft = whiteRookMovedLeft;
        window.whiteRookMovedRight = whiteRookMovedRight;
        window.blackRookMovedLeft = blackRookMovedLeft;
        window.blackRookMovedRight = blackRookMovedRight;
    }

    resetStacks();
    resetHintHighlights();

    initBoard();
    currentTurn = 'white';
    window.currentTurn = currentTurn;
    window.currentBoard = board;
    reviewInitial = captureCurrentSnapshot();
    initAnalysisTree();
    reviewRetryMode = false;

    const whiteRadio = document.getElementById('humanWhite');
    const blackRadio = document.getElementById('humanBlack');
    if (whiteRadio) whiteRadio.checked = humanColor === 'white';
    if (blackRadio) blackRadio.checked = humanColor === 'black';

    updateTurnMessage();

    if (!localMode && humanColor === 'black') {
        scheduleAIMove();
    }

    const ribbon = document.getElementById('reviewRibbon');
    if (ribbon) {
        ribbon.textContent = '';
        ribbon.classList.add('hidden');
    }
    setHintLabel();
    const showBtn = document.getElementById('showButton');
    if (showBtn) showBtn.textContent = 'Mostrar';
    setReviewActionsEnabled(false);
    updateReviewActionVisibility();
    setReviewPanelVisible(false);
}

// Patch isCheckmate to disparar revisão ao final
if (typeof window !== 'undefined' && typeof window.isCheckmate === 'function' && !window.__isCheckmatePatched) {
    const originalIsCheckmate = window.isCheckmate;
    window.isCheckmate = function(color, boardState, isSimulation = false) {
        const result = originalIsCheckmate(color, boardState, isSimulation);
        if (result && !isSimulation) {
            gameOver = true;
            window.gameOver = true;
            reviewAvailable = true;
        }
        return result;
    };
    window.__isCheckmatePatched = true;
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
        undoButton.addEventListener('click', async () => {
            if (analysisMode) {
                analysisUndoMove();
                return;
            }
            if (reviewActive) {
                if (reviewRetryMode) {
                    updateGameMessage('Modo tentativa ativo. Clique em Continuar para voltar à revisão.');
                    return;
                }
                if (bestPreviewActive) {
                    if (reviewLineIndex > 1) {
                        showBestLineAtStep(reviewLineIndex - 1);
                        updateGameMessage('Use Próximo para avançar na linha sugerida; Continuar para voltar à revisão.');
                    } else {
                        exitBestLineDemo();
                        updateGameMessage('Revisão ativa. Use Voltar/Próximo para navegar.');
                    }
                    return;
                }
                if (!reviewShowing) {
                    updateGameMessage('Clique em Mostrar para iniciar a revisão.');
                    return;
                }
                await showReviewPosition(reviewIndex - 1, true);
                return;
            }
            undoMove();
        });
    }

    const nextButton = document.getElementById('nextButton');
    if (nextButton) {
        nextButton.addEventListener('click', async () => {
            if (analysisMode) {
                analysisNextMove();
                return;
            }
            if (reviewActive) {
                if (reviewRetryMode) {
                    updateGameMessage('Modo tentativa ativo. Clique em Continuar para voltar à revisão.');
                    return;
                }
                if (bestPreviewActive) {
                    if (reviewLineIndex < reviewLineMoves.length) {
                        await applyLineStep(reviewLineIndex);
                        updateGameMessage('Use Voltar para recuar na linha; Continuar para voltar à revisão.');
                    } else {
                        updateGameMessage('Linha sugerida chegou ao fim. Clique em Continuar para voltar à revisão.');
                    }
                    return;
                }
                if (!reviewShowing) {
                    updateGameMessage('Clique em Mostrar para iniciar a revisão.');
                    return;
                }
                await showReviewPosition(reviewIndex + 1, true);
                return;
            }
            redoMove();
        });
    }

    const hintButton = document.getElementById('hintButton');
    if (hintButton) {
        hintButton.addEventListener('click', showHints);
    }
    const flipBoardButton = document.getElementById('flipBoardButton');
    if (flipBoardButton) {
        flipBoardButton.addEventListener('click', () => {
            if (!localMode) return;
            selectedPiece = null;
            localBoardFlipped = !localBoardFlipped;
            if (typeof window !== 'undefined') {
                window.localBoardFlipped = localBoardFlipped;
            }
            updateBoardFlipButton();
            renderBoard();
            updateTurnMessage();
        });
        updateBoardFlipButton();
    }
    const savePgnButton = document.getElementById('savePgnButton');
    if (savePgnButton) {
        savePgnButton.addEventListener('click', saveAnalysisPgn);
    }
    const loadPgnButton = document.getElementById('loadPgnButton');
    const loadPgnInput = document.getElementById('loadPgnInput');
    if (loadPgnButton && loadPgnInput) {
        loadPgnButton.addEventListener('click', () => loadPgnInput.click());
        loadPgnInput.addEventListener('change', () => {
            const file = loadPgnInput.files && loadPgnInput.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => loadAnalysisPgnText(String(reader.result || ''));
            reader.onerror = () => updateGameMessage('Nao foi possivel ler o PGN.');
            reader.readAsText(file);
            loadPgnInput.value = '';
        });
    }
    const exitAnalysisButton = document.getElementById('exitAnalysisButton');
    if (exitAnalysisButton) {
        exitAnalysisButton.addEventListener('click', exitAnalysisMode);
    }
    const showButton = document.getElementById('showButton');
    if (showButton) {
        showButton.addEventListener('click', async () => {
            if (showButton.disabled) return;
            if (!reviewActive) {
                updateGameMessage('Inicie a revisão para usar Mostrar.');
                return;
            }
            if (bestPreviewActive && reviewLineExpanded) {
                exitBestLineDemo();
                return;
            }
            if (bestPreviewActive) {
                if (reviewLineIndex < reviewLineMoves.length) {
                    await applyLineStep(reviewLineIndex);
                    reviewLineExpanded = true;
                    showButton.textContent = 'Ocultar';
                    updateReviewActionCtas(getCurrentReviewEntry());
                    updateGameMessage('Linha sugerida em exibição. Clique em Ocultar para voltar à análise.');
                } else {
                    updateGameMessage('Linha sugerida chegou ao fim. Clique em Continuar para voltar à revisão.');
                }
                return;
            }
            const currentEntry = getCurrentReviewEntry();
            if (currentEntry && currentEntry.requiresSuggestion) {
                await playBetterLine();
                if (bestPreviewActive && reviewLineIndex < reviewLineMoves.length) {
                    await applyLineStep(reviewLineIndex);
                    reviewLineExpanded = true;
                    showButton.textContent = 'Ocultar';
                    updateReviewActionCtas(getCurrentReviewEntry());
                }
            } else {
                updateGameMessage('Sem continuação sugerida para este lance.');
            }
        });
    }

    const bestButton = document.getElementById('bestButton');
    if (bestButton) {
        bestButton.addEventListener('click', () => {
            if (bestButton.disabled) return;
            playBetterLine();
        });
    }

    const exitReviewButton = document.getElementById('exitReviewButton');
    if (exitReviewButton) {
        exitReviewButton.addEventListener('click', () => {
            if (bestPreviewActive || reviewRetryMode) {
                exitBestLineDemo();
                return;
            }
            updateGameMessage('Revisão ativa. Use Voltar/Próximo para navegar.');
        });
    }

    const menuButton = document.getElementById('menuButton');
    if (menuButton) {
        menuButton.addEventListener('click', () => {
            if (reviewAvailable) {
                showReviewPrompt();
            } else {
                updateGameMessage('Partida em andamento. Conclua para revisar.');
            }
        });
    }

    const reviewStartBtn = document.getElementById('reviewStartBtn');
    if (reviewStartBtn) {
        reviewStartBtn.addEventListener('click', () => {
            enterReviewMode();
        });
    }

    const reviewCloseBtn = document.getElementById('reviewCloseBtn');
    if (reviewCloseBtn) {
        reviewCloseBtn.addEventListener('click', () => {
            hideReviewPrompt();
        });
    }

    document.querySelectorAll('[data-review-nav]').forEach(btn => {
        btn.addEventListener('click', async () => {
            if (!reviewActive || !reviewActionsEnabled) return;
            if (reviewRetryMode) {
                updateGameMessage('Modo tentativa ativo. Clique em Continuar para voltar à revisão.');
                return;
            }
            const action = btn.dataset.reviewNav;
            if (bestPreviewActive) {
                if (action === 'start') {
                    showBestLineAtStep(0);
                } else if (action === 'prev') {
                    if (reviewLineIndex > 1) showBestLineAtStep(reviewLineIndex - 1);
                    else exitBestLineDemo();
                } else if (action === 'next') {
                    if (reviewLineIndex < reviewLineMoves.length) await applyLineStep(reviewLineIndex);
                    else updateGameMessage('Linha sugerida chegou ao fim. Clique em Continuar para voltar à revisão.');
                } else if (action === 'end') {
                    if (reviewLineMoves.length) await applyLineStep(reviewLineMoves.length - 1);
                }
                return;
            }
            if (action === 'start') {
                await showReviewPosition(0, true);
            } else if (action === 'prev') {
                await showReviewPosition(reviewIndex - 1, true);
            } else if (action === 'next') {
                await showReviewPosition(reviewIndex + 1, true);
            } else if (action === 'end') {
                await showReviewPosition(reviewMoves.length, true);
            }
        });
    });

    const exportBtn = document.getElementById('exportReviewBtn');
    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            exportReviewToFile();
        });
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
  if (typeof window.isCheckmate === 'function' && window.isCheckmate(opp, window.board)) {
    if (analysisMode) recordAnalysisMoveFromHistory();
    return;
  }
  if (typeof window.announceCheck === 'function') window.announceCheck(opp);
  if (typeof window.switchTurn === 'function') window.switchTurn();
  if (analysisMode) recordAnalysisMoveFromHistory();
}





// Função para completar o movimento após promoção
// Em main.js

function completeMoveAfterPromotion() {
    // ESTA FUNÇÃO AGORA CUIDARÁ DE TODO O FLUXO APÓS A PROMOÇÃO

    currentTurn = aiColor;
    window.currentTurn = currentTurn;
    window.currentBoard = board;

    announceCheck();

    if (isCheckmate(currentTurn, board)) {
        return; 
    }

    updateTurnMessage();
    if (currentTurn === aiColor) {
        scheduleAIMove();
    }
}


function switchTurn() {
    
    if(gameOver) return; // Se o jogo acabou, não faz nada.

    currentTurn = currentTurn === 'white' ? 'black' : 'white';
    window.currentTurn = currentTurn;
    window.currentBoard = board;

    updateTurnMessage();

    if (reviewRetryMode) {
        setTimeout(() => {
            if (reviewRetryMode) {
                showBestHintArrow().catch(() => {});
            }
        }, 20);
        return;
    }

    if (localMode) {
        if (aiMoveTimeout) {
            clearTimeout(aiMoveTimeout);
            aiMoveTimeout = null;
        }
        return;
    }
    if (currentTurn === aiColor) {
        scheduleAIMove();
    } else {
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
    const isFlipped = isBoardFlipped();
    table.classList.toggle('flipped', isFlipped);
    const fileRow = isFlipped ? 0 : 7;
    const rankCol = isFlipped ? 7 : 0;
    const rowOrder = isFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
    const colOrder = isFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

    for (const i of rowOrder) {
        const row = document.createElement('tr');
        for (const j of colOrder) {
            const cell = document.createElement('td');
            cell.dataset.row = String(i);
            cell.dataset.col = String(j);
            const baseClass = (i + j) % 2 === 0 ? 'white' : 'black';
            cell.className = baseClass;
            if (i === fileRow) {
                cell.dataset.file = String.fromCharCode(97 + j);
            }
            if (j === rankCol) {
                cell.dataset.rank = String(8 - i);
            }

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
    updateTurnMessage();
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
    hintHighlights.forEach(move => {
        const fromCell = table.querySelector(`td[data-row="${move.from.row}"][data-col="${move.from.col}"]`);
        const toCell = table.querySelector(`td[data-row="${move.to.row}"][data-col="${move.to.col}"]`);
        if (fromCell) fromCell.classList.add('hint-source');
        if (toCell) toCell.classList.add('hint-target');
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

function removeHintArrow() {
    const layer = document.getElementById('hintArrowLayer');
    if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
}

function getCellCenter(row, col) {
    const cell = document.querySelector(`.chessboard td[data-row="${row}"][data-col="${col}"]`);
    if (!cell) return null;
    const r = cell.getBoundingClientRect();
    return {
        x: r.left + r.width / 2 + window.scrollX,
        y: r.top + r.height / 2 + window.scrollY,
        w: r.width,
        h: r.height
    };
}

function drawHintArrow(move) {
    removeHintArrow();
    const fromC = getCellCenter(move.from.row, move.from.col);
    const toC = getCellCenter(move.to.row, move.to.col);
    if (!fromC || !toC) return;

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('id', 'hintArrowLayer');
    svg.setAttribute('width', `${document.documentElement.scrollWidth}`);
    svg.setAttribute('height', `${document.documentElement.scrollHeight}`);
    svg.style.position = 'absolute';
    svg.style.top = '0';
    svg.style.left = '0';
    svg.style.pointerEvents = 'none';
    svg.style.zIndex = '5000';

    const isKnight = Math.abs(move.from.row - move.to.row) === 2 && Math.abs(move.from.col - move.to.col) === 1
      || Math.abs(move.from.row - move.to.row) === 1 && Math.abs(move.from.col - move.to.col) === 2;

    const points = [];
    points.push({ x: fromC.x, y: fromC.y });

    if (isKnight) {
        const dx = toC.x - fromC.x;
        const dy = toC.y - fromC.y;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        const signX = Math.sign(dx) || 1;
        const signY = Math.sign(dy) || 1;
        const primaryHorizontal = absDx > absDy;
        if (primaryHorizontal) {
            // move 2 cols horizontally, then 1 vertically
            points.push({ x: fromC.x + signX * absDx, y: fromC.y });
        } else {
            // move 2 rows vertically, then 1 horizontal
            points.push({ x: fromC.x, y: fromC.y + signY * absDy });
        }
    }
    points.push({ x: toC.x, y: toC.y });

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#ff9900');
    path.setAttribute('stroke-width', '8');
    path.setAttribute('stroke-linecap', 'butt');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('points', points.map(p => `${p.x},${p.y}`).join(' '));
    svg.appendChild(path);

    // arrow head (encurta a linha para não invadir a seta)
    const tip = points[points.length - 1];
    const prev = points[points.length - 2];
    const angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    const size = 26;
    const headOffset = 10;
    const baseX = tip.x - headOffset * Math.cos(angle);
    const baseY = tip.y - headOffset * Math.sin(angle);

    // atualiza o último segmento para terminar na base da seta
    const trimmedPoints = points.slice(0, -1).concat([{ x: baseX, y: baseY }]);
    path.setAttribute('points', trimmedPoints.map(p => `${p.x},${p.y}`).join(' '));
    const left = {
        x: tip.x - size * Math.cos(angle - Math.PI / 6),
        y: tip.y - size * Math.sin(angle - Math.PI / 6)
    };
    const right = {
        x: tip.x - size * Math.cos(angle + Math.PI / 6),
        y: tip.y - size * Math.sin(angle + Math.PI / 6)
    };
    const head = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    head.setAttribute('fill', '#ff9900');
    head.setAttribute('points', `${tip.x},${tip.y} ${left.x},${left.y} ${right.x},${right.y}`);
    svg.appendChild(head);

    document.body.appendChild(svg);
}

function parseUciMove(uci) {
    if (!uci) return null;
    if (typeof uci === 'object' && uci.from && uci.to) {
        const fromRow = Number(uci.from.row);
        const fromCol = Number(uci.from.col);
        const toRow = Number(uci.to.row);
        const toCol = Number(uci.to.col);
        if ([fromCol, fromRow, toCol, toRow].some(v => Number.isNaN(v) || v < 0 || v > 7)) return null;
        return {
            from: { row: fromRow, col: fromCol },
            to: { row: toRow, col: toCol }
        };
    }
    if (typeof uci !== 'string' || uci.length < 4) return null;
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
  if (typeof window !== 'undefined' && typeof window.currentTurn === 'string') {
    currentTurn = window.currentTurn;
  }
  if (reviewActive && !reviewRetryMode) {
    updateGameMessage('A revisão está ativa. Use Voltar/Próximo ou Continuar.');
    return;
  }
  if (gameOver || promotionPending || window.__animando) return;
  const activeSide = reviewRetryMode ? currentTurn : (localMode ? currentTurn : humanColor);
  if (currentTurn !== activeSide) {
    updateTurnMessage();
    return;
  }
  resetHintHighlights();
  removeHintArrow();

  if (selectedPiece !== null) {
    const { row: fromRow, col: fromCol } = selectedPiece;
    const piece = board[fromRow][fromCol];
    const pieceColor = piece === piece.toUpperCase() ? 'white' : 'black';
    if (pieceColor !== activeSide) {
      selectedPiece = null;
      renderBoard();
      return;
    }

    // deseleciona se clicou na mesma casa
    if (fromRow === row && fromCol === col) {
      selectedPiece = null;
      updateTurnMessage();
      renderBoard();
      return;
    }

    // clicou em outra peça do próprio lado -> troca seleção
    const clickedPiece = board[row][col];
    if (clickedPiece !== undefined) {
      const clickedColor = clickedPiece === clickedPiece.toUpperCase() ? 'white' : 'black';
      if (clickedColor === activeSide) {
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
          {
              actor: (analysisMode || reviewRetryMode) ? 'analysis' : 'human',
              duration: 280,
              easing: 'ease-in-out',
              skipAnimation: false,
              skipRecord: reviewRetryMode,
              skipHistory: reviewRetryMode
          }
        );

        // se abriu modal de promoção, para por aqui (a troca de turno acontece após a escolha)
        if (window.promotionPending) return;

        if (analysisMode) {
          recordAnalysisMoveFromHistory();
        }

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
      const pieceColor = piece === piece.toUpperCase() ? 'white' : 'black';
      if (pieceColor === activeSide) {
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
    updateTurnMessage();
    return false;
}

async function showHints() {
    if (reviewActive) {
        if (!reviewRetryMode) {
            reviewRetryMode = true;
            reviewRetryAnchorIndex = reviewIndex;
            const entry = getCurrentReviewEntry();
            reviewRetryBaseline = entry && entry.snapshot
                ? cloneSnapshotState(entry.snapshot)
                : captureCurrentSnapshot();
            bestPreviewActive = false;
            reviewLineExpanded = false;
            reviewLineMoves = [];
            reviewLineIndex = 0;
            reviewLineForIndex = -1;
            if (reviewRetryBaseline) {
                restoreSnapshotState({ ...reviewRetryBaseline, gameOver: false });
                renderBoard();
            }
            setHintLabel();
            updateReviewActionCtas(getCurrentReviewEntry());
            updateGameMessage('Modo tentativa ativo. Faça um lance; use Dica para ver seta de melhor jogada.');
        } else {
            await showBestHintArrow();
        }
        return;
    }
    if (gameOver || promotionPending || __animando || undoInProgress || redoInProgress) return;
    if (!localMode && currentTurn !== humanColor) {
        updateTurnMessage('As dicas estarão disponíveis no seu turno.');
        return;
    }
    await showBestHintArrow();
}

async function getBestMoveFromEngine(forceMaxDepth = false) {
    let bestMove = null;
    const prevRating = typeof window.aiRating === 'number' ? window.aiRating : 2000;
    if (typeof window.getBestMoveFromStockfish === 'function') {
        try {
            if (forceMaxDepth) window.aiRating = 4000;
            const uciMove = await window.getBestMoveFromStockfish();
            if (typeof uciMove === 'string' && uciMove && uciMove !== '0000') {
                bestMove = parseUciMove(uciMove);
            }
        } catch (err) {
            console.error('Erro ao obter melhor lance do Stockfish:', err);
        } finally {
            window.aiRating = prevRating;
        }
    }
    if (!bestMove && typeof window.getHintMovesFromStockfish === 'function') {
        try {
            if (forceMaxDepth) window.aiRating = 4000;
            const uciMoves = await window.getHintMovesFromStockfish(1);
            if (Array.isArray(uciMoves) && uciMoves[0]) {
                bestMove = parseUciMove(uciMoves[0]);
            }
        } catch (err) {
            console.error('Erro ao obter dica do Stockfish:', err);
        } finally {
            window.aiRating = prevRating;
        }
    }
    if (!bestMove && typeof window.generateAllLegalMoves === 'function') {
        try {
            const all = window.generateAllLegalMoves(currentTurn, board) || [];
            if (all[0]) {
                bestMove = {
                    from: { row: all[0].from.row, col: all[0].from.col },
                    to: { row: all[0].to.row, col: all[0].to.col }
                };
            }
        } catch (err) {
            console.error('Erro ao gerar dica alternativa:', err);
        }
    }
    return bestMove;
}

async function getBestLineFromEngine(maxPlies = 4) {
    const moves = [];
    const prevRating = typeof window.aiRating === 'number' ? window.aiRating : 2000;
    if (typeof window.getPrincipalVariationFromStockfish === 'function') {
        try {
            window.aiRating = 4000;
            const uciMoves = await window.getPrincipalVariationFromStockfish(maxPlies, 900);
            if (Array.isArray(uciMoves)) {
                for (const uci of uciMoves) {
                    const parsed = parseHistoryMove(uci);
                    if (parsed) moves.push(parsed);
                }
            }
        } catch (err) {
            console.error('Erro ao obter linha sugerida:', err);
        } finally {
            window.aiRating = prevRating;
        }
    } else if (typeof window.getHintMovesFromStockfish === 'function') {
        try {
            window.aiRating = 4000;
            const uciMoves = await window.getHintMovesFromStockfish(maxPlies);
            if (Array.isArray(uciMoves)) {
                for (const uci of uciMoves) {
                    const parsed = parseHistoryMove(uci);
                    if (parsed) moves.push(parsed);
                }
            }
        } catch (err) {
            console.error('Erro ao obter linha sugerida:', err);
        } finally {
            window.aiRating = prevRating;
        }
    }
    return moves;
}

async function getSuggestedLineForReviewIndex(index, maxPlies = 4) {
    if (!Number.isFinite(index) || index <= 0) return [];
    const sessionId = reviewAnalysisSession;
    if (reviewBestLineCache instanceof Map && reviewBestLineCache.has(index)) {
        const cached = reviewBestLineCache.get(index);
        const resolved = await Promise.resolve(cached);
        return cloneParsedMoveList(resolved);
    }
    const before = Array.isArray(reviewTimeline) ? reviewTimeline[index - 1] : null;
    if (!before || !before.snapshot) return [];

    const pending = queueReviewEngineTask(async () => {
        const restore = captureCurrentSnapshot();
        try {
            restoreSnapshotState(cloneSnapshotState(before.snapshot), { skipRender: true, skipMessages: true });
            const line = await getBestLineFromEngine(maxPlies);
            const cloned = cloneParsedMoveList(line);
            if (sessionId === reviewAnalysisSession && cloned[0] && reviewBestMoveCache instanceof Map && !reviewBestMoveCache.has(index)) {
                reviewBestMoveCache.set(index, cloneParsedMove(cloned[0]));
            }
            return cloned;
        } catch (_) {
            return [];
        } finally {
            restoreSnapshotState(restore, { skipRender: true, skipMessages: true });
        }
    });

    if (sessionId === reviewAnalysisSession && reviewBestLineCache instanceof Map) {
        reviewBestLineCache.set(index, pending);
    }
    const resolved = await pending;
    const cloned = cloneParsedMoveList(resolved);
    if (sessionId === reviewAnalysisSession && reviewBestLineCache instanceof Map) {
        reviewBestLineCache.set(index, cloned);
    }
    return cloneParsedMoveList(cloned);
}

async function showBestHintArrow() {
    resetHintHighlights();
    removeHintArrow();
    const bestMove = await getBestMoveFromEngine(true);
    if (!bestMove) {
        updateGameMessage('Nenhuma dica disponível no momento.');
        return;
    }
    hintHighlights = [bestMove];
    renderBoard();
    drawHintArrow(bestMove);
    updateGameMessage('Melhor lance sugerido em destaque.');
}

async function animateReviewUndo(entry) {
    if (!entry || !entry.lastMove) return;
    if (typeof window === 'undefined' || typeof window.animateUndoSnapshot !== 'function') return;
    const move = entry.lastMove;
    if (!move.from || !move.to) return;
    const pieceAtDestination = board?.[move.to.row]?.[move.to.col];
    if (typeof pieceAtDestination === 'undefined') return;
    try {
        await window.animateUndoSnapshot({
            performedMove: {
                from: { row: move.from.row, col: move.from.col },
                to: { row: move.to.row, col: move.to.col },
                piece: pieceAtDestination,
                promotion: move.promotion || null
            }
        }, { duration: BEST_LINE_REWIND_DURATION, easing: 'ease-in-out' });
    } catch (err) {
        console.warn('Falha ao animar retorno antes da linha sugerida:', err);
    }
}

async function playBetterLine() {
    if (!reviewActive) {
        updateGameMessage('Inicie a revisão para usar a opção Melhor.');
        return;
    }
    if (reviewRetryMode) {
        updateGameMessage('Clique em Continuar para sair do modo de tentativa antes de usar Melhor.');
        return;
    }
    reviewRetryMode = false;
    reviewShowing = true;
    reviewShowDefaultLabel = true;
    reviewLineExpanded = false;
    resetHintHighlights();
    removeHintArrow();
    clearReviewMoveBadges();
    const baselineIndex = Number.isFinite(reviewIndex) ? reviewIndex : 0;
    reviewLineForIndex = baselineIndex;
    if (!reviewTimeline.length) {
        buildReviewTimeline();
    }
    const originalSnapshot = captureCurrentSnapshot();
    let baselineSnapshot = originalSnapshot;
    let entryToUndo = null;
    let clamped = baselineIndex;
    if (reviewTimeline.length) {
        clamped = Math.max(0, Math.min(baselineIndex, reviewTimeline.length - 1));
        entryToUndo = reviewTimeline[clamped] || null;
        const previousIdx = Math.max(0, clamped - 1);
        const candidate = reviewTimeline[previousIdx] && reviewTimeline[previousIdx].snapshot;
        if (candidate) {
            baselineSnapshot = cloneSnapshotState(candidate);
        }
    }
    bestBaseline = baselineSnapshot;
    reviewShowBaseline = bestBaseline;
    if (bestBaseline) {
        restoreSnapshotState({ ...bestBaseline, gameOver: false }, { skipRender: true, skipMessages: true });
    }
    updateGameMessage('Obtendo linha sugerida...');
    reviewLineMoves = await getSuggestedLineForReviewIndex(baselineIndex, 4);
    reviewLineIndex = 0;
    if (!Array.isArray(reviewLineMoves) || !reviewLineMoves.length) {
        reviewLineForIndex = -1;
        if (originalSnapshot) {
            restoreSnapshotState(originalSnapshot);
        }
        reviewLinePlaybackSnapshot = null;
        updateGameMessage('Nenhuma jogada melhor encontrada.');
        return;
    }
    if (originalSnapshot) {
        restoreSnapshotState(originalSnapshot, { skipRender: true, skipMessages: true });
    }
    await animateReviewUndo(entryToUndo);
    if (bestBaseline) {
        restoreSnapshotState({ ...bestBaseline, gameOver: false }, { skipMessages: true });
    }
    const first = reviewLineMoves[0];
    let animated = false;
    try {
        await animateAndApplyMove({
            from: { row: first.from.row, col: first.from.col },
            to: { row: first.to.row, col: first.to.col },
            piece: board[first.from.row][first.from.col],
            promotion: first.promotion || null
        }, { actor: 'analysis', duration: BEST_LINE_ANIMATION_DURATION, easing: 'ease-out', skipRecord: true, skipHistory: true, skipTurnSwitch: true });
        animated = true;
    } catch (_) {
        applyReviewMoveInstant(first, 0);
    }
    if (animated) {
        advanceTurnNoAI();
    }
    renderBoard();
    reviewLinePlaybackSnapshot = captureCurrentSnapshot();
    bestPreviewActive = true;
    reviewLineIndex = 1;
    const showBtn = document.getElementById('showButton');
    if (showBtn) showBtn.textContent = 'Mostrar';
    setHintLabel();
    updateReviewActionCtas(getCurrentReviewEntry());
    if (reviewIndex > 0 && Array.isArray(reviewTimeline) && reviewTimeline[reviewIndex]) {
        const currentEntry = reviewTimeline[reviewIndex];
        const previous = reviewTimeline[reviewIndex - 1] || null;
        const next = reviewTimeline[reviewIndex + 1] || null;
        const suggestedMoveText = getSuggestedMoveTextForReviewIndex(reviewIndex, first);
        const suggestedLineText = getSuggestedLineTextForReviewIndex(reviewIndex, reviewLineMoves);
        const annotation = buildReviewAnnotation(
            reviewIndex,
            currentEntry.lastMove,
            previous ? previous.lastMove : null,
            next ? next.lastMove : null,
            suggestedMoveText,
            suggestedLineText
        );
        currentEntry.annotation = annotation;
        const commentEl = document.getElementById('reviewComment');
        if (commentEl) commentEl.textContent = annotation;
        const commentModal = document.getElementById('reviewCommentModal');
        if (commentModal) commentModal.textContent = annotation;
    }
    updateGameMessage('Melhor lance aplicado. Clique em Mostrar para seguir a linha sugerida.');
}

function updateTurnMessage() {
    if (reviewRetryMode) {
        updateGameMessage(`Modo tentativa: jogue pelas ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}.`);
        return;
    }
    if (analysisMode) {
        const variants = analysisCurrentNode && analysisCurrentNode.children ? analysisCurrentNode.children.length : 0;
        const suffix = variants > 1 ? ` (${variants} variantes)` : '';
        updateGameMessage(`Analise: turno das ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}${suffix}`);
        return;
    }
    if (localMode) {
        updateGameMessage(`Turno das ${currentTurn === 'white' ? 'Brancas' : 'Pretas'}`);
        return;
    }
    if (currentTurn === humanColor) {
        updateGameMessage(`Sua vez (${humanColor === 'white' ? 'Brancas' : 'Pretas'})`);
    } else {
        updateGameMessage(`IA (${currentTurn === 'white' ? 'Brancas' : 'Pretas'}) está pensando...`);
    }
}
if (typeof window !== 'undefined') {
    window.updateTurnMessage = updateTurnMessage;
}

function advanceTurnNoAI() {
    currentTurn = currentTurn === 'white' ? 'black' : 'white';
    window.currentTurn = currentTurn;
    window.currentBoard = board;
}

function queueReviewEngineTask(task) {
    const run = reviewEngineTaskQueue.then(task, task);
    reviewEngineTaskQueue = run.catch(() => {});
    return run;
}

function cloneParsedMove(moveLike) {
    const parsed = parseHistoryMove(moveLike);
    if (!parsed) return null;
    return {
        from: { row: parsed.from.row, col: parsed.from.col },
        to: { row: parsed.to.row, col: parsed.to.col },
        promotion: parsed.promotion || null,
        raw: parsed.raw || moveToUciString(parsed)
    };
}

function cloneParsedMoveList(moves) {
    if (!Array.isArray(moves)) return [];
    return moves.map(cloneParsedMove).filter(Boolean);
}

function showReviewPrompt() {
    const modal = document.getElementById('reviewModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    reviewActive = false;
    reviewShowing = false;
    reviewRetryMode = false;
    reviewLineMoves = [];
    reviewLineIndex = 0;
    reviewLineExpanded = false;
    reviewLineForIndex = -1;
    reviewShowBaseline = null;
    reviewRetryBaseline = null;
    reviewRetryAnchorIndex = 0;
    reviewBestMoveCache = new Map();
    reviewBestLineCache = new Map();
    reviewAnalysisSession += 1;
    updateReviewActionVisibility();
    setHintLabel();
    const ribbon = document.getElementById('reviewRibbon');
    if (ribbon) {
        ribbon.textContent = '';
        ribbon.classList.add('hidden');
    }
    const status = document.getElementById('reviewStatus');
    if (status) status.textContent = '';
    const toggle = document.getElementById('reviewToggleBtn');
    if (toggle) toggle.textContent = 'Iniciar Revisão';
    const comment = document.getElementById('reviewComment');
    if (comment) comment.textContent = '';
    const commentModal = document.getElementById('reviewCommentModal');
    if (commentModal) commentModal.textContent = '';
    const showBtn = document.getElementById('showButton');
    if (showBtn) showBtn.textContent = 'Mostrar';
    setReviewActionsEnabled(false);
    updateReviewActionVisibility();
    setReviewPanelVisible(false);
}

function hideReviewPrompt() {
    const modal = document.getElementById('reviewModal');
    if (!modal) return;
    modal.classList.add('hidden');
}

function captureCurrentSnapshot() {
    return {
        board: board.map(r => (Array.isArray(r) ? r.slice() : [])),
        currentTurn,
        enPassantTarget: enPassantTarget ? { ...enPassantTarget } : null,
        promotionPending,
        promotionSquare: promotionSquare ? { ...promotionSquare } : null,
        whiteKingMoved,
        blackKingMoved,
        whiteRookMovedLeft,
        whiteRookMovedRight,
        blackRookMovedLeft,
        blackRookMovedRight,
        whiteHasCastled,
        blackHasCastled,
        moveHistory: Array.isArray(moveHistory) ? moveHistory.slice() : [],
        ply,
        gameOver
    };
}

function cloneSnapshotState(state) {
    if (!state) return null;
    return {
        board: Array.isArray(state.board) ? state.board.map(r => (Array.isArray(r) ? r.slice() : [])) : [],
        currentTurn: state.currentTurn || 'white',
        enPassantTarget: state.enPassantTarget ? { ...state.enPassantTarget } : null,
        promotionPending: !!state.promotionPending,
        promotionSquare: state.promotionSquare ? { ...state.promotionSquare } : null,
        whiteKingMoved: !!state.whiteKingMoved,
        blackKingMoved: !!state.blackKingMoved,
        whiteRookMovedLeft: !!state.whiteRookMovedLeft,
        whiteRookMovedRight: !!state.whiteRookMovedRight,
        blackRookMovedLeft: !!state.blackRookMovedLeft,
        blackRookMovedRight: !!state.blackRookMovedRight,
        whiteHasCastled: !!state.whiteHasCastled,
        blackHasCastled: !!state.blackHasCastled,
        moveHistory: Array.isArray(state.moveHistory) ? state.moveHistory.slice() : [],
        ply: typeof state.ply === 'number' ? state.ply : 0,
        gameOver: !!state.gameOver
    };
}

function createAnalysisNode(move = null, parent = null) {
    return {
        id: analysisNodeSeq++,
        move,
        parent,
        children: [],
        snapshotAfter: null,
        preferredChildIndex: 0
    };
}

function initAnalysisTree() {
    analysisNodeSeq = 0;
    analysisRoot = createAnalysisNode(null, null);
    analysisRoot.snapshotAfter = cloneSnapshotState(captureCurrentSnapshot());
    analysisCurrentNode = analysisRoot;
    if (typeof window !== 'undefined') {
        window.analysisRoot = analysisRoot;
        window.analysisCurrentNode = analysisCurrentNode;
    }
    renderAnalysisMovePanel();
}

function getAnalysisPath(node = analysisCurrentNode) {
    const path = [];
    let cur = node;
    while (cur && cur.parent) {
        path.unshift(cur.move);
        cur = cur.parent;
    }
    return path;
}

function recordAnalysisMoveFromHistory() {
    if (!analysisMode || !analysisCurrentNode || !Array.isArray(window.moveHistory) || !window.moveHistory.length) return;
    const move = String(window.moveHistory[window.moveHistory.length - 1] || '').trim();
    if (!move) return;
    const hadChildren = analysisCurrentNode.children.length > 0;
    let child = analysisCurrentNode.children.find(item => item.move === move);
    if (!child) {
        child = createAnalysisNode(move, analysisCurrentNode);
        analysisCurrentNode.children.push(child);
    }
    child.snapshotAfter = cloneSnapshotState(captureCurrentSnapshot());
    if (!hadChildren) {
        analysisCurrentNode.preferredChildIndex = analysisCurrentNode.children.indexOf(child);
    }
    analysisCurrentNode = child;
    if (typeof window !== 'undefined') window.analysisCurrentNode = analysisCurrentNode;
    moveHistory = getAnalysisPath();
    window.moveHistory = moveHistory;
    renderAnalysisMovePanel();
}

function isAnalysisAncestor(ancestor, node) {
    let cur = node;
    while (cur) {
        if (cur === ancestor) return true;
        cur = cur.parent;
    }
    return false;
}

async function restoreAnalysisNode(node, opts = {}) {
    if (!node || !node.snapshotAfter) return false;
    const animate = opts.animate !== false;
    const currentNode = analysisCurrentNode;

    if (animate && currentNode && node !== currentNode && currentNode.parent !== node && isAnalysisAncestor(node, currentNode)) {
        let cur = currentNode;
        while (cur && cur !== node) {
            const parent = cur.parent;
            if (!parent) break;
            await restoreAnalysisNode(parent, { animate: true });
            cur = analysisCurrentNode;
        }
        return analysisCurrentNode === node;
    }

    if (animate && node.parent && currentNode !== node.parent && currentNode !== node) {
        await restoreAnalysisNode(node.parent, { animate: false });
        return restoreAnalysisNode(node, { animate: true });
    }

    if (animate && currentNode && node.parent === currentNode && node.move && typeof window.animateAndApplyMove === 'function') {
        const mv = parseHistoryMove(node.move);
        const piece = board?.[mv?.from?.row]?.[mv?.from?.col];
        if (mv && piece) {
            try {
                await window.animateAndApplyMove(
                    { from: mv.from, to: mv.to, piece, promotion: mv.promotion || null },
                    { actor: 'analysis', duration: 360, easing: 'ease-in-out', skipAnimation: false, skipRecord: true, skipHistory: true }
                );
                restoreSnapshotState(cloneSnapshotState(node.snapshotAfter), { skipRender: true, skipMessages: true });
                analysisCurrentNode = node;
                if (typeof window !== 'undefined') window.analysisCurrentNode = analysisCurrentNode;
                moveHistory = getAnalysisPath(node);
                window.moveHistory = moveHistory;
                gameOver = false;
                window.gameOver = false;
                renderBoard();
                renderAnalysisMovePanel();
                updateTurnMessage();
                return true;
            } catch (err) {
                console.error('Falha ao animar lance da analise:', err);
            }
        }
    }

    if (animate && currentNode && currentNode.parent === node && currentNode.move && typeof window.animatePieceVisual === 'function') {
        const mv = parseHistoryMove(currentNode.move);
        const piece = board?.[mv?.to?.row]?.[mv?.to?.col];
        if (mv && piece) {
            try {
                await window.animatePieceVisual(
                    { row: mv.to.row, col: mv.to.col },
                    { row: mv.from.row, col: mv.from.col },
                    piece,
                    { duration: 300, easing: 'ease-in-out', skipAnimation: false }
                );
            } catch (err) {
                console.error('Falha ao animar retorno da analise:', err);
            }
        }
    }

    restoreSnapshotState(cloneSnapshotState(node.snapshotAfter));
    analysisCurrentNode = node;
    if (typeof window !== 'undefined') window.analysisCurrentNode = analysisCurrentNode;
    moveHistory = getAnalysisPath(node);
    window.moveHistory = moveHistory;
    gameOver = false;
    window.gameOver = false;
    renderBoard();
    renderAnalysisMovePanel();
    updateTurnMessage();
    return true;
}

async function analysisUndoMove() {
    const now = Date.now();
    if (now - analysisLastNavigationAt < 320) return;
    analysisLastNavigationAt = now;
    if (analysisNavigationInProgress) return;
    if (!analysisMode || !analysisCurrentNode || !analysisCurrentNode.parent) {
        updateGameMessage('Nenhum lance para voltar.');
        return;
    }
    analysisNavigationInProgress = true;
    try {
        const current = analysisCurrentNode;
        const target = current.parent;
        const mv = parseHistoryMove(current.move);
        const piece = board?.[mv?.to?.row]?.[mv?.to?.col];
        const restoredPieceAtOrigin = target?.snapshotAfter?.board?.[mv?.from?.row]?.[mv?.from?.col];
        if (mv && piece && typeof window.animatePieceVisual === 'function') {
            try {
                await window.animatePieceVisual(
                    { row: mv.to.row, col: mv.to.col },
                    { row: mv.from.row, col: mv.from.col },
                    piece,
                    {
                        duration: 300,
                        easing: 'ease-in-out',
                        skipAnimation: false,
                        hideTargetUntilEnd: !!restoredPieceAtOrigin
                    }
                );
            } catch (err) {
                console.error('Falha ao animar retorno da analise:', err);
            }
        }
        await restoreAnalysisNode(target, { animate: false });
    } finally {
        analysisNavigationInProgress = false;
    }
}

async function analysisNextMove() {
    const now = Date.now();
    if (now - analysisLastNavigationAt < 320) return;
    analysisLastNavigationAt = now;
    if (analysisNavigationInProgress) return;
    if (!analysisMode || !analysisCurrentNode || !analysisCurrentNode.children.length) {
        updateGameMessage('Nenhuma variante para avancar.');
        return;
    }
    const idx = Math.max(0, Math.min(analysisCurrentNode.preferredChildIndex || 0, analysisCurrentNode.children.length - 1));
    analysisNavigationInProgress = true;
    try {
        await restoreAnalysisNode(analysisCurrentNode.children[idx]);
    } finally {
        analysisNavigationInProgress = false;
    }
}

function exitAnalysisMode() {
    analysisMode = false;
    localMode = false;
    if (typeof window !== 'undefined') {
        window.analysisMode = false;
        window.localMode = false;
    }
    const setupModal = document.getElementById('setupModal');
    const mainShell = document.getElementById('mainShell');
    if (setupModal) setupModal.classList.remove('hidden');
    if (mainShell) mainShell.classList.add('hidden');
    updateBoardFlipButton();
    updateAnalysisControls();
    updateGameMessage('Configure a partida para comecar');
}

function getAnalysisNodePly(node) {
    let plyIndex = 0;
    let cur = node;
    while (cur && cur.parent) {
        plyIndex++;
        cur = cur.parent;
    }
    return plyIndex;
}

function toPortugueseMoveText(text) {
    if (!text) return '';
    return String(text).replace(/^N/, 'C').replace(/^Q/, 'D').replace(/^R/, 'T').replace(/^K/, 'R');
}

function analysisDisplayMove(parentNode, childNode) {
    const snapshot = parentNode && parentNode.snapshotAfter ? parentNode.snapshotAfter : (analysisRoot && analysisRoot.snapshotAfter);
    return toPortugueseMoveText(formatMoveFromSnapshot(snapshot, childNode.move) || prettyUci(childNode.move));
}

function appendAnalysisText(container, text, className = '') {
    const span = document.createElement('span');
    span.textContent = text;
    if (className) span.className = className;
    container.appendChild(span);
    return span;
}

function appendAnalysisMoveButton(container, parentNode, childNode, plyIndex, isVariationStart = false, trailingSpace = true) {
    if (plyIndex % 2 === 0) {
        appendAnalysisText(container, `${Math.floor(plyIndex / 2) + 1}. `, 'analysis-move-number');
    } else if (isVariationStart) {
        appendAnalysisText(container, `${Math.floor(plyIndex / 2) + 1}... `, 'analysis-move-number');
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'analysis-move-token';
    if (childNode === analysisCurrentNode) button.classList.add('is-active');
    button.textContent = analysisDisplayMove(parentNode, childNode);
    button.title = childNode.move;
    button.addEventListener('click', async () => {
        const now = Date.now();
        if (now - analysisLastNavigationAt < 320) return;
        analysisLastNavigationAt = now;
        if (analysisNavigationInProgress) return;
        analysisNavigationInProgress = true;
        try {
            await restoreAnalysisNode(childNode);
        } finally {
            analysisNavigationInProgress = false;
        }
    });
    container.appendChild(button);
    if (trailingSpace) appendAnalysisText(container, ' ');
}

function renderAnalysisVariation(container, parentNode, childNode, plyIndex) {
    appendAnalysisMoveButton(container, parentNode, childNode, plyIndex, true, !!(childNode.children && childNode.children.length));
    renderAnalysisLine(container, childNode, plyIndex + 1);
}

function renderAnalysisLine(container, parentNode, plyIndex) {
    if (!parentNode || !Array.isArray(parentNode.children) || !parentNode.children.length) return;
    const mainIndex = Math.max(0, Math.min(parentNode.preferredChildIndex || 0, parentNode.children.length - 1));
    const main = parentNode.children[mainIndex];
    appendAnalysisMoveButton(container, parentNode, main, plyIndex, false);
    parentNode.children.forEach((child, idx) => {
        if (idx === mainIndex) return;
        appendAnalysisText(container, '(', 'analysis-paren');
        renderAnalysisVariation(container, parentNode, child, plyIndex);
        appendAnalysisText(container, ') ', 'analysis-paren');
    });
    renderAnalysisLine(container, main, plyIndex + 1);
}

function renderAnalysisMovePanel() {
    if (typeof document === 'undefined') return;
    const box = document.getElementById('analysisMoveText');
    if (!box) return;
    box.innerHTML = '';
    if (!analysisRoot || !analysisRoot.children || !analysisRoot.children.length) {
        const empty = document.createElement('div');
        empty.className = 'analysis-empty';
        empty.textContent = 'Nenhuma jogada registrada.';
        box.appendChild(empty);
        return;
    }
    const line = document.createElement('div');
    line.className = 'analysis-line';
    renderAnalysisLine(line, analysisRoot, 0);
    box.appendChild(line);
}

function getPgnMovePrefix(plyIndex) {
    const moveNo = Math.floor(plyIndex / 2) + 1;
    return plyIndex % 2 === 0 ? `${moveNo}.` : `${moveNo}...`;
}

function analysisMoveText(parentNode, childNode) {
    const snapshot = parentNode && parentNode.snapshotAfter ? parentNode.snapshotAfter : (analysisRoot && analysisRoot.snapshotAfter);
    const san = formatMoveFromSnapshot(snapshot, childNode.move) || prettyUci(childNode.move);
    return `${san} {[%uci ${childNode.move}]}`;
}

function renderAnalysisPgnLine(parentNode, plyIndex) {
    if (!parentNode || !Array.isArray(parentNode.children) || !parentNode.children.length) return '';
    const mainIndex = Math.max(0, Math.min(parentNode.preferredChildIndex || 0, parentNode.children.length - 1));
    const main = parentNode.children[mainIndex];
    const parts = [`${getPgnMovePrefix(plyIndex)} ${analysisMoveText(parentNode, main)}`];
    parentNode.children.forEach((child, idx) => {
        if (idx === mainIndex) return;
        const variation = renderAnalysisPgnMoveAndContinuation(parentNode, child, plyIndex);
        if (variation) parts.push(`(${variation})`);
    });
    const continuation = renderAnalysisPgnLine(main, plyIndex + 1);
    if (continuation) parts.push(continuation);
    return parts.join(' ');
}

function renderAnalysisPgnMoveAndContinuation(parentNode, childNode, plyIndex) {
    const parts = [`${getPgnMovePrefix(plyIndex)} ${analysisMoveText(parentNode, childNode)}`];
    const continuation = renderAnalysisPgnLine(childNode, plyIndex + 1);
    if (continuation) parts.push(continuation);
    return parts.join(' ');
}

function buildAnalysisPgn() {
    if (!analysisRoot) initAnalysisTree();
    const body = renderAnalysisPgnLine(analysisRoot, 0) || '*';
    const today = new Date();
    const date = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, '0'),
        String(today.getDate()).padStart(2, '0')
    ].join('.');
    return [
        '[Event "Analise"]',
        '[Site "Xadrez Javascript"]',
        `[Date "${date}"]`,
        '[Round "-"]',
        '[White "Brancas"]',
        '[Black "Pretas"]',
        '[Result "*"]',
        '',
        body
    ].join('\n');
}

function saveAnalysisPgn() {
    if (!analysisMode) return;
    const blob = new Blob([buildAnalysisPgn()], { type: 'application/x-chess-pgn;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'analise.pgn';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        URL.revokeObjectURL(url);
        a.remove();
    }, 50);
    updateGameMessage('Analise salva em PGN.');
}

function tokenizePgnWithUciComments(text) {
    const tokens = [];
    let i = 0;
    while (i < text.length) {
        const ch = text[i];
        if (/\s/.test(ch)) {
            i++;
            continue;
        }
        if (ch === '(' || ch === ')') {
            tokens.push(ch);
            i++;
            continue;
        }
        if (ch === '{') {
            const end = text.indexOf('}', i + 1);
            const comment = text.slice(i + 1, end === -1 ? text.length : end);
            const match = comment.match(/\[%uci\s+([a-h][1-8][a-h][1-8][qrbn]?)\]/i);
            if (match) tokens.push({ type: 'uci', move: match[1].toLowerCase() });
            i = end === -1 ? text.length : end + 1;
            continue;
        }
        while (i < text.length && !/\s|\(|\)|\{/.test(text[i])) i++;
    }
    return tokens;
}

function buildAnalysisTreeFromPgn(text) {
    const tokens = tokenizePgnWithUciComments(text);
    const root = createAnalysisNode(null, null);
    root.snapshotAfter = cloneSnapshotState(captureCurrentSnapshot());
    let current = root;
    const stack = [];
    for (const token of tokens) {
        if (token === '(') {
            stack.push(current);
            current = current && current.parent ? current.parent : root;
        } else if (token === ')') {
            current = stack.pop() || root;
        } else if (token && token.type === 'uci') {
            let child = current.children.find(item => item.move === token.move);
            if (!child) {
                child = createAnalysisNode(token.move, current);
                current.children.push(child);
            }
            current = child;
        }
    }
    return root;
}

function applyAnalysisParsedMove(mv) {
    if (!mv || !board) return false;
    const piece = board?.[mv.from.row]?.[mv.from.col];
    if (!piece || !isLegalMove(piece, mv.from.row, mv.from.col, mv.to.row, mv.to.col, board, mv)) return false;
    const isPawn = String(piece).toUpperCase() === 'P';
    const isKing = String(piece).toUpperCase() === 'K';
    const isCastle = isKing && Math.abs(mv.to.col - mv.from.col) === 2;
    let capturedPiece = board?.[mv.to.row]?.[mv.to.col];
    if (isPawn && mv.from.col !== mv.to.col && !capturedPiece && enPassantTarget && enPassantTarget.row === mv.to.row && enPassantTarget.col === mv.to.col) {
        const capRow = piece === 'P' ? mv.to.row + 1 : mv.to.row - 1;
        capturedPiece = board[capRow]?.[mv.to.col];
        if (board[capRow]) board[capRow][mv.to.col] = undefined;
    }
    board[mv.to.row][mv.to.col] = mv.promotion
        ? (piece === piece.toUpperCase() ? mv.promotion.toUpperCase() : mv.promotion.toLowerCase())
        : piece;
    board[mv.from.row][mv.from.col] = undefined;
    if (isCastle) {
        const rookFromCol = mv.to.col > mv.from.col ? 7 : 0;
        const rookToCol = mv.to.col > mv.from.col ? 5 : 3;
        const rook = board[mv.from.row][rookFromCol];
        board[mv.from.row][rookFromCol] = undefined;
        if (rook) board[mv.from.row][rookToCol] = rook;
        if (piece === 'K') whiteHasCastled = window.whiteHasCastled = true;
        if (piece === 'k') blackHasCastled = window.blackHasCastled = true;
    }
    setCastleFlagsOnMove(piece, mv.from.row, mv.from.col, mv.to.row, mv.to.col, capturedPiece);
    whiteKingMoved = !!window.whiteKingMoved;
    blackKingMoved = !!window.blackKingMoved;
    whiteRookMovedLeft = !!window.whiteRookMovedLeft;
    whiteRookMovedRight = !!window.whiteRookMovedRight;
    blackRookMovedLeft = !!window.blackRookMovedLeft;
    blackRookMovedRight = !!window.blackRookMovedRight;
    updateEnPassantTarget(piece, mv.from.row, mv.to.row, mv.to.col);
    currentTurn = currentTurn === 'white' ? 'black' : 'white';
    window.currentTurn = currentTurn;
    ply++;
    window.ply = ply;
    moveHistory.push(moveToUciString(mv));
    window.moveHistory = moveHistory;
    return true;
}

function hydrateAnalysisTreeSnapshots(root) {
    const hydrateChildren = (node) => {
        for (const child of node.children) {
            restoreSnapshotState(cloneSnapshotState(node.snapshotAfter), { skipRender: true, skipMessages: true });
            const mv = parseHistoryMove(child.move);
            if (!applyAnalysisParsedMove(mv)) return false;
            child.snapshotAfter = cloneSnapshotState(captureCurrentSnapshot());
            if (!hydrateChildren(child)) return false;
        }
        return true;
    };
    return hydrateChildren(root);
}

function deepestMainlineNode(root) {
    let node = root;
    while (node && node.children && node.children.length) {
        const idx = Math.max(0, Math.min(node.preferredChildIndex || 0, node.children.length - 1));
        node = node.children[idx];
    }
    return node || root;
}

function loadAnalysisPgnText(text) {
    if (!analysisMode) return;
    const preserved = captureCurrentSnapshot();
    startNewGame(humanColor, 'analysis');
    const root = buildAnalysisTreeFromPgn(text);
    if (!hydrateAnalysisTreeSnapshots(root)) {
        restoreSnapshotState(preserved);
        initAnalysisTree();
        updateGameMessage('Nao foi possivel carregar este PGN.');
        return;
    }
    analysisRoot = root;
    if (typeof window !== 'undefined') window.analysisRoot = analysisRoot;
    restoreAnalysisNode(deepestMainlineNode(analysisRoot), { animate: false });
    updateGameMessage('PGN carregado para analise.');
}

function setReviewPanelVisible(visible) {
    const panel = document.getElementById('reviewPanel');
    if (panel) panel.classList.toggle('hidden', !visible);
    if (visible) {
        const analysisPanel = document.getElementById('analysisPanel');
        if (analysisPanel) analysisPanel.classList.add('hidden');
    } else if (analysisMode) {
        const analysisPanel = document.getElementById('analysisPanel');
        if (analysisPanel) analysisPanel.classList.remove('hidden');
    }
}

function buildMoveMarkerHtml(entry) {
    if (!entry || !entry.markerSymbol) return '';
    const markerClass = entry.markerClass ? ` ${entry.markerClass}` : '';
    const markerLabel = entry.markerLabel ? ` title="${entry.markerLabel}"` : '';
    return `<span class="move-pill-marker${markerClass}"${markerLabel}>${entry.markerSymbol}</span>`;
}

function renderReviewMoveList(activeIndex = reviewIndex) {
    const list = document.getElementById('reviewMoveList');
    if (!list) return;
    if (!Array.isArray(reviewMoves) || !reviewMoves.length) {
        list.innerHTML = '<div class="review-empty">Nenhum lance registrado.</div>';
        return;
    }
    if (!Array.isArray(reviewTimeline) || reviewTimeline.length !== (reviewMoves.length + 1)) {
        if (reviewInitial) buildReviewTimeline();
    }
    const sanMoves = reviewMoves.map((mv, idx) => {
        const timelineEntry = Array.isArray(reviewTimeline) ? reviewTimeline[idx + 1] : null;
        if (timelineEntry && timelineEntry.lastMove && timelineEntry.lastMove.sanLike) {
            return timelineEntry.lastMove.sanLike;
        }
        const parsed = parseHistoryMove(mv);
        return parsed ? buildSanLikeFromHistory(parsed, idx) : '';
    });
    const activeMove = Math.max(0, activeIndex);
    const rows = [];
    for (let i = 0; i < sanMoves.length; i += 2) {
        const moveNo = (i / 2) + 1;
        const whiteIdx = i + 1;
        const blackIdx = i + 2;
        const white = sanMoves[i] || '...';
        const black = sanMoves[i + 1] || '';
        const whiteActive = activeMove === whiteIdx ? 'is-active' : '';
        const blackActive = activeMove === blackIdx ? 'is-active' : '';
        const whiteEntry = Array.isArray(reviewTimeline) ? reviewTimeline[whiteIdx] : null;
        const blackEntry = Array.isArray(reviewTimeline) ? reviewTimeline[blackIdx] : null;
        const whiteMarker = buildMoveMarkerHtml(whiteEntry);
        const blackMarker = buildMoveMarkerHtml(blackEntry);
        const whiteClass = whiteEntry && whiteEntry.markerClass ? ` ${whiteEntry.markerClass}` : '';
        const blackClass = blackEntry && blackEntry.markerClass ? ` ${blackEntry.markerClass}` : '';
        rows.push(`
            <div class="review-move-row">
                <span class="move-no">${moveNo}.</span>
                <button class="move-pill ${whiteActive}${whiteClass}" data-move-idx="${whiteIdx}">
                    <span class="move-pill-text">${white}</span>${whiteMarker}
                </button>
                <button class="move-pill ${blackActive}${blackClass}" data-move-idx="${blackIdx}">
                    <span class="move-pill-text">${black || '&nbsp;'}</span>${blackMarker}
                </button>
            </div>
        `);
    }
    list.innerHTML = rows.join('');
    list.querySelectorAll('[data-move-idx]').forEach(btn => {
        btn.addEventListener('click', async (ev) => {
            const idx = parseInt(ev.currentTarget.dataset.moveIdx, 10);
            if (Number.isFinite(idx)) {
                await showReviewPosition(idx, true);
            }
        });
    });
}

function buildReviewTimeline() {
    reviewTimeline = [];
    reviewBestMoveCache = new Map();
    reviewBestLineCache = new Map();
    reviewAnalysisSession += 1;
    if (!reviewInitial) {
        reviewInitial = captureCurrentSnapshot();
    }
    if (!Array.isArray(reviewMoves) || !reviewMoves.length) return;
    const preserved = captureCurrentSnapshot();

    restoreSnapshotState({ ...reviewInitial, gameOver: false }, { skipRender: true, skipMessages: true });
    const startSnapshot = cloneSnapshotState(captureCurrentSnapshot());
    reviewTimeline.push({
        snapshot: startSnapshot,
        annotation: '',
        statusLabel: 'Início da partida',
        lastMove: null
    });

    for (let i = 0; i < reviewMoves.length; i++) {
        const mvStr = reviewMoves[i];
        const mvObj = parseHistoryMove(mvStr);
        const lastMove = applyReviewMoveInstant(mvObj, i);
        const snap = cloneSnapshotState(captureCurrentSnapshot());
        const statusLabel = `Lance ${i + 1} de ${reviewMoves.length}`;
        reviewTimeline.push({ snapshot: snap, annotation: '', statusLabel, lastMove });
    }

    for (let i = 0; i < reviewTimeline.length; i++) {
        if (i === 0) {
            reviewTimeline[i].annotation = 'Início da partida. Use Próximo para avançar.';
            reviewTimeline[i].markerSymbol = '';
            reviewTimeline[i].markerCategory = 'neutral';
            reviewTimeline[i].markerClass = 'marker-neutral';
            reviewTimeline[i].markerLabel = '';
            reviewTimeline[i].requiresSuggestion = false;
            continue;
        }
        const entry = reviewTimeline[i];
        const previous = reviewTimeline[i - 1];
        const next = reviewTimeline[i + 1];
        if (entry.lastMove && next && next.lastMove && next.lastMove.isCheckmate) {
            entry.lastMove.allowedMate = true;
        }
        if (entry.lastMove && next && entry.snapshot && next.snapshot) {
            const lossInfo = summarizeMaterialLoss(entry.snapshot.board, next.snapshot.board, entry.lastMove.side);
            if (lossInfo.lossScore > 0) {
                entry.lastMove.allowedMaterialLoss = lossInfo.lossScore;
                entry.lastMove.lostPieces = lossInfo.lostPieces;
            }
        }
        const classification = classifyReviewMove(entry.lastMove, next ? next.lastMove : null, i);
        entry.markerSymbol = classification.symbol;
        entry.markerCategory = classification.category;
        entry.markerClass = classification.markerClass;
        entry.markerLabel = classification.openingName ? `${classification.label}: ${classification.openingName}` : classification.label;
        entry.openingName = classification.openingName || '';
        entry.requiresSuggestion = !!classification.requiresSuggestion;
        entry.annotation = buildReviewAnnotation(i, entry.lastMove, previous ? previous.lastMove : null, next ? next.lastMove : null);
    }

    reviewAnalysisCache = {
        generatedAt: new Date().toISOString(),
        moves: reviewMoves.slice(),
        timeline: reviewTimeline.map((entry, idx) => ({
            moveNumber: idx,
            status: entry.statusLabel,
            annotation: entry.annotation,
            snapshot: entry.snapshot
        }))
    };

    try {
        localStorage.setItem('lastReviewAnalysis', JSON.stringify(reviewAnalysisCache));
    } catch (_) {}

    restoreSnapshotState(preserved, { skipRender: true, skipMessages: true });
    renderBoard();
    updateTurnMessage();
}

function exportReviewToFile() {
    if (!Array.isArray(reviewTimeline) || !reviewTimeline.length) {
        updateGameMessage('Sem análise para exportar.');
        return;
    }
    const payload = reviewAnalysisCache || {
        generatedAt: new Date().toISOString(),
        moves: reviewMoves.slice(),
        timeline: reviewTimeline.map((entry, idx) => ({
            moveNumber: idx,
            status: entry.statusLabel,
            annotation: entry.annotation,
            snapshot: entry.snapshot
        }))
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'review-analysis.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        URL.revokeObjectURL(url);
        a.remove();
    }, 50);
    updateGameMessage('Análise exportada (JSON).');
}

function coordToAlgebra(row, col) {
    return String.fromCharCode(97 + col) + (8 - row);
}

function parseHistoryMove(uci) {
    if (uci && typeof uci === 'object' && uci.from && uci.to) {
        const base = parseUciMove(uci);
        if (!base) return null;
        return {
            ...base,
            promotion: uci.promotion || null,
            raw: typeof uci.raw === 'string' ? uci.raw : null
        };
    }
    const base = parseUciMove(uci);
    if (!base) return null;
    return {
        ...base,
        promotion: uci && uci.length >= 5 ? uci[4] : null,
        raw: uci
    };
}

function prettyUci(uci) {
    if (!uci) return '';
    const core = `${uci.slice(0, 2)}→${uci.slice(2, 4)}`;
    const promo = uci[4] ? `=${uci[4].toUpperCase()}` : '';
    return core + promo;
}

function moveToUciString(move) {
    const parsed = parseHistoryMove(move);
    if (!parsed) return '';
    const from = coordToAlgebra(parsed.from.row, parsed.from.col);
    const to = coordToAlgebra(parsed.to.row, parsed.to.col);
    const promotion = parsed.promotion ? String(parsed.promotion).toLowerCase() : '';
    return `${from}${to}${promotion}`;
}

function formatMoveFromSnapshot(snapshot, moveLike) {
    const mv = parseHistoryMove(moveLike);
    if (!mv || !snapshot || !Array.isArray(snapshot.board)) {
        const uciText = moveToUciString(moveLike);
        return uciText ? prettyUci(uciText) : '';
    }
    const tempBoard = snapshot.board.map(row => Array.isArray(row) ? row.slice() : []);
    const piece = tempBoard?.[mv.from.row]?.[mv.from.col];
    if (!piece) {
        const uciText = mv.raw || moveToUciString(mv);
        return uciText ? prettyUci(uciText) : '';
    }
    let captured = tempBoard?.[mv.to.row]?.[mv.to.col];
    const isPawn = String(piece).toUpperCase() === 'P';
    const isKing = String(piece).toUpperCase() === 'K';
    const isCastle = isKing && Math.abs(mv.to.col - mv.from.col) === 2;
    const ep = snapshot.enPassantTarget || null;
    const isEnPassant = !!(isPawn && mv.from.col !== mv.to.col && !captured && ep && ep.row === mv.to.row && ep.col === mv.to.col);
    if (isEnPassant) {
        const capRow = piece === 'P' ? mv.to.row + 1 : mv.to.row - 1;
        captured = tempBoard?.[capRow]?.[mv.to.col];
    }
    const finalPiece = mv.promotion
        ? (piece === piece.toUpperCase() ? mv.promotion.toUpperCase() : mv.promotion.toLowerCase())
        : piece;
    return buildSanLike(piece, mv, captured, isCastle, isEnPassant, finalPiece);
}

function buildSanLikeFromHistory(mv, moveIndex = 0) {
    const snapshot = Array.isArray(reviewTimeline) && reviewTimeline[moveIndex] && reviewTimeline[moveIndex].snapshot
        ? reviewTimeline[moveIndex].snapshot
        : reviewInitial;
    return formatMoveFromSnapshot(snapshot, mv);
}

function describeSequence(startIdx, depth = 3) {
    if (!Array.isArray(reviewMoves) || !reviewMoves.length) return '';
    const slice = reviewMoves.slice(startIdx, startIdx + depth);
    if (!slice.length) return '';
    return slice.map((mv, offset) => {
        const moveIndex = startIdx + offset;
        if (Array.isArray(reviewTimeline) && typeof mv === 'string') {
            const entry = reviewTimeline[moveIndex + 1];
            if (entry && entry.lastMove && entry.lastMove.sanLike) {
                return entry.lastMove.sanLike;
            }
        }
        const obj = parseHistoryMove(mv);
        if (!obj) return '';
        const snapshot = reviewShowBaseline || bestBaseline || (reviewInitial ? cloneSnapshotState(reviewInitial) : null);
        return snapshot ? formatMoveFromSnapshot(snapshot, obj) : prettyUci(moveToUciString(obj));
    }).join(', ');
}

function buildSanLike(piece, mv, capturedPiece, isCastle, isEnPassant, finalPiece) {
    if (!mv) return '';
    if (isCastle) return mv.to.col > mv.from.col ? 'O-O' : 'O-O-O';
    const dest = coordToAlgebra(mv.to.row, mv.to.col);
    const promo = mv.promotion ? `=${String(mv.promotion).toUpperCase()}` : '';
    const isPawn = String(piece).toUpperCase() === 'P';
    if (isPawn) {
        const capMark = (capturedPiece || isEnPassant) ? 'x' : '';
        const fromFile = String.fromCharCode(97 + mv.from.col);
        return `${capMark ? fromFile : ''}${capMark}${dest}${promo}`;
    }
    const capMark = (capturedPiece || isEnPassant) ? 'x' : '';
    return `${String(finalPiece || piece).toUpperCase()}${capMark}${dest}${promo}`;
}

function applyReviewMoveInstant(mv, moveNumber = 0) {
    if (!mv || !board) return null;
    const piece = board?.[mv.from.row]?.[mv.from.col];
    if (!piece) return null;

    const pieceValues = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    const isPawn = String(piece).toUpperCase() === 'P';
    const isKing = String(piece).toUpperCase() === 'K';
    const isCastle = isKing && Math.abs(mv.to.col - mv.from.col) === 2;
    let capturedPiece = board?.[mv.to.row]?.[mv.to.col];
    let isEnPassant = false;
    let finalPiece = piece;
    let impactScore = 0;

    if (isCastle) {
        const rookFromCol = mv.to.col > mv.from.col ? 7 : 0;
        const rookToCol = mv.to.col > mv.from.col ? 5 : 3;
        const rook = board[mv.from.row][rookFromCol];
        board[mv.from.row][rookFromCol] = undefined;
        board[mv.from.row][mv.from.col] = undefined;
        board[mv.to.row][mv.to.col] = piece;
        if (rook) board[mv.to.row][rookToCol] = rook;
        if (piece === 'K') {
            whiteHasCastled = true;
            window.whiteHasCastled = true;
        } else if (piece === 'k') {
            blackHasCastled = true;
            window.blackHasCastled = true;
        }
        enPassantTarget = null;
        window.enPassantTarget = null;
    } else {
        isEnPassant = isPawn && mv.from.col !== mv.to.col && !capturedPiece;
        if (isEnPassant) {
            const capRow = piece === 'P' ? mv.to.row + 1 : mv.to.row - 1;
            capturedPiece = board[capRow]?.[mv.to.col];
            if (board[capRow]) board[capRow][mv.to.col] = undefined;
        }
        finalPiece = mv.promotion
            ? (piece === piece.toUpperCase() ? mv.promotion.toUpperCase() : mv.promotion.toLowerCase())
            : piece;
        board[mv.to.row][mv.to.col] = finalPiece;
        board[mv.from.row][mv.from.col] = undefined;
        updateEnPassantTarget(piece, mv.from.row, mv.to.row, mv.to.col);
    }

    if (capturedPiece) {
        impactScore += pieceValues[String(capturedPiece).toLowerCase()] || 0;
    }
    if (mv.promotion) {
        impactScore += (pieceValues[String(mv.promotion).toLowerCase()] || 0) - (pieceValues.p || 1);
    }

    if (typeof setCastleFlagsOnMove === 'function') {
        try {
            setCastleFlagsOnMove(piece, mv.from.row, mv.from.col, mv.to.row, mv.to.col, capturedPiece);
        } catch (_) {}
        whiteKingMoved = !!window.whiteKingMoved;
        blackKingMoved = !!window.blackKingMoved;
        whiteRookMovedLeft = !!window.whiteRookMovedLeft;
        whiteRookMovedRight = !!window.whiteRookMovedRight;
        blackRookMovedLeft = !!window.blackRookMovedLeft;
        blackRookMovedRight = !!window.blackRookMovedRight;
        whiteHasCastled = !!window.whiteHasCastled;
        blackHasCastled = !!window.blackHasCastled;
    }

    moveHistory = reviewMoves.slice(0, moveNumber + 1);
    window.moveHistory = moveHistory;

    currentTurn = currentTurn === 'white' ? 'black' : 'white';
    window.currentTurn = currentTurn;

    const sanLike = buildSanLike(piece, mv, capturedPiece, isCastle, isEnPassant, finalPiece);
    const sequence = describeSequence(moveNumber + 1, 3);
    const moveSide = piece === piece.toUpperCase() ? 'white' : 'black';
    const movingColor = moveSide === 'white' ? 'Brancas' : 'Pretas';
    let isMate = false;
    try {
        if (typeof window !== 'undefined' && typeof window.isCheckmate === 'function') {
            isMate = window.isCheckmate(currentTurn, board, true);
        } else if (typeof isCheckmate === 'function') {
            isMate = isCheckmate(currentTurn, board, true);
        }
    } catch (_) {
        isMate = false;
    }
    return {
        sanLike,
        sequence,
        color: movingColor,
        side: moveSide,
        impactScore,
        isCheckmate: isMate,
        from: { row: mv.from.row, col: mv.from.col },
        to: { row: mv.to.row, col: mv.to.col },
        raw: mv.raw || null
    };
}

const MATERIAL_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const MATERIAL_LABELS = { q: 'dama', r: 'torre', b: 'bispo', n: 'cavalo', p: 'peao' };

function countPiecesBySide(boardState) {
    const counts = {
        white: { p: 0, n: 0, b: 0, r: 0, q: 0 },
        black: { p: 0, n: 0, b: 0, r: 0, q: 0 }
    };
    if (!Array.isArray(boardState)) return counts;
    for (let r = 0; r < 8; r++) {
        const row = boardState[r];
        if (!Array.isArray(row)) continue;
        for (let c = 0; c < 8; c++) {
            const piece = row[c];
            if (!piece) continue;
            const side = piece === piece.toUpperCase() ? 'white' : 'black';
            const type = String(piece).toLowerCase();
            if (counts[side] && typeof counts[side][type] === 'number') {
                counts[side][type] += 1;
            }
        }
    }
    return counts;
}

function summarizeMaterialLoss(beforeBoard, afterBoard, side) {
    const before = countPiecesBySide(beforeBoard);
    const after = countPiecesBySide(afterBoard);
    const beforeSide = before[side] || {};
    const afterSide = after[side] || {};
    const lostPieces = [];
    let lossScore = 0;
    ['q', 'r', 'b', 'n', 'p'].forEach((pieceType) => {
        const diff = (beforeSide[pieceType] || 0) - (afterSide[pieceType] || 0);
        if (diff > 0) {
            lossScore += diff * (MATERIAL_VALUES[pieceType] || 0);
            for (let i = 0; i < diff; i++) {
                lostPieces.push(MATERIAL_LABELS[pieceType] || 'peca');
            }
        }
    });
    return { lossScore, lostPieces };
}

function formatLossDetails(lossScore, lostPieces) {
    if (Array.isArray(lostPieces) && lostPieces.length) {
        if (lostPieces.length === 1) {
            return ` Perdeu ${lostPieces[0]}.`;
        }
        const unique = Array.from(new Set(lostPieces));
        if (unique.length === 1) {
            return ` Perdeu ${lostPieces.length} ${unique[0]}s.`;
        }
        return ` Perdeu ${unique.join(' e ')}.`;
    }
    if (lossScore > 0) {
        return ` Perdeu material (${lossScore}).`;
    }
    return '';
}

const REVIEW_MARKERS = {
    brilliant: { symbol: '!!', label: 'Brilhante', markerClass: 'marker-brilliant', requiresSuggestion: false },
    excellent: { symbol: '!', label: 'Excelente', markerClass: 'marker-excellent-blue', requiresSuggestion: false },
    best: { symbol: '★', label: 'Melhor', markerClass: 'marker-best-star', requiresSuggestion: false },
    excellentThumb: { symbol: '👍', label: 'Excelente', markerClass: 'marker-excellent-thumb', requiresSuggestion: false },
    good: { symbol: '✓', label: 'Bom', markerClass: 'marker-good-check', requiresSuggestion: false },
    book: { symbol: '📖', label: 'Livro', markerClass: 'marker-book', requiresSuggestion: false },
    inaccuracy: { symbol: '?!', label: 'Imprecisão', markerClass: 'marker-inaccuracy', requiresSuggestion: true },
    error: { symbol: '?', label: 'Erro', markerClass: 'marker-error', requiresSuggestion: true },
    missed: { symbol: 'X', label: 'Chance Perdida', markerClass: 'marker-missed', requiresSuggestion: true },
    blunder: { symbol: '??', label: 'Gafe', markerClass: 'marker-blunder', requiresSuggestion: true },
    neutral: { symbol: '', label: '', markerClass: 'marker-neutral', requiresSuggestion: false }
};

const BOOK_OPENINGS = [
    { name: 'Defesa Siciliana', moves: ['e2e4', 'c7c5'] },
    { name: 'Defesa Francesa', moves: ['e2e4', 'e7e6'] },
    { name: 'Defesa Caro-Kann', moves: ['e2e4', 'c7c6'] },
    { name: 'Gambito do Rei', moves: ['e2e4', 'e7e5', 'f2f4'] },
    { name: 'Ruy Lopez', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'] },
    { name: 'Abertura Italiana', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'] },
    { name: 'Gambito da Rainha', moves: ['d2d4', 'd7d5', 'c2c4'] },
    { name: 'Defesa Eslava', moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6'] },
    { name: 'Sistema London', moves: ['d2d4', 'd7d5', 'c1f4'] },
    { name: 'Sistema London', moves: ['d2d4', 'g8f6', 'c1f4'] }
];

function getReviewMarker(key) {
    return REVIEW_MARKERS[key] || REVIEW_MARKERS.neutral;
}

function getOpeningInfoForMoveIndex(moveIndex) {
    if (!Number.isFinite(moveIndex) || moveIndex <= 0 || !Array.isArray(reviewMoves) || !reviewMoves.length) {
        return null;
    }
    const playedMoves = reviewMoves.slice(0, moveIndex).map(moveToUciString).filter(Boolean);
    if (!playedMoves.length) return null;
    let bestMatch = null;
    for (const opening of BOOK_OPENINGS) {
        if (!opening || !Array.isArray(opening.moves)) continue;
        if (playedMoves.length > opening.moves.length) continue;
        let matches = true;
        for (let i = 0; i < playedMoves.length; i++) {
            if (opening.moves[i] !== playedMoves[i]) {
                matches = false;
                break;
            }
        }
        if (matches && (!bestMatch || opening.moves.length > bestMatch.moves.length)) {
            bestMatch = opening;
        }
    }
    return bestMatch ? { name: bestMatch.name, depth: bestMatch.moves.length } : null;
}

function classifyReviewMove(lastMove, nextMove, moveIndex = 0) {
    const wrap = (key, extra = {}) => {
        const marker = getReviewMarker(key);
        return {
            symbol: marker.symbol,
            label: marker.label,
            markerClass: marker.markerClass,
            category: key,
            requiresSuggestion: !!marker.requiresSuggestion,
            openingName: '',
            ...extra
        };
    };

    if (!lastMove) return wrap('neutral');

    const materialLoss = Number(lastMove.allowedMaterialLoss || 0);
    const moveImpact = Number(lastMove.impactScore || 0);
    const openingInfo = getOpeningInfoForMoveIndex(moveIndex);

    if (lastMove.isCheckmate) return wrap('brilliant');
    if (lastMove.allowedMate && nextMove && nextMove.isCheckmate) return wrap('blunder');
    if (materialLoss >= 5) return wrap('blunder');
    if (materialLoss >= 3) return wrap('error');
    if (materialLoss > 0) return wrap('missed');
    if (openingInfo) return wrap('book', { openingName: openingInfo.name });
    if (moveImpact >= 8) return wrap('brilliant');
    if (moveImpact >= 5) return wrap('excellent');
    if (moveImpact >= 3) return wrap('best');
    if (moveImpact >= 2) return wrap('excellentThumb');
    if (moveImpact >= 1) return wrap('good');
    if (moveImpact < 0) return wrap('inaccuracy');
    return wrap('good');
}

function getCurrentReviewEntry() {
    if (!Array.isArray(reviewTimeline) || !reviewTimeline.length) return null;
    const idx = Math.max(0, Math.min(reviewIndex, reviewTimeline.length - 1));
    return reviewTimeline[idx] || null;
}

function clearReviewMoveBadges() {
    document.querySelectorAll('.review-move-badge').forEach((el) => el.remove());
}

function drawReviewMoveBadge(entry) {
    clearReviewMoveBadges();
    if (!entry || !entry.lastMove || !entry.lastMove.to || !entry.markerSymbol) return;
    const cell = document.querySelector(`.chessboard td[data-row="${entry.lastMove.to.row}"][data-col="${entry.lastMove.to.col}"]`);
    if (!cell) return;
    const badge = document.createElement('span');
    const markerClass = entry.markerClass ? ` ${entry.markerClass}` : '';
    badge.className = `review-move-badge${markerClass}`;
    badge.textContent = entry.markerSymbol;
    if (entry.markerLabel) badge.title = entry.markerLabel;
    cell.appendChild(badge);
}

function updateReviewActionCtas(entry = null) {
    const showBtn = document.getElementById('showButton');
    const bestBtn = document.getElementById('bestButton');
    if (!showBtn || !bestBtn) return;

    showBtn.classList.remove('review-action-hot', 'review-action-active', 'review-action-muted');
    bestBtn.classList.remove('review-action-hot', 'review-action-active', 'review-action-muted');

    if (!reviewActive || !reviewActionsEnabled) return;

    if (reviewRetryMode) {
        showBtn.classList.add('review-action-muted');
        bestBtn.classList.add('review-action-muted');
        return;
    }

    if (bestPreviewActive) {
        bestBtn.classList.add('review-action-muted');
        if (reviewLineExpanded) {
            showBtn.classList.add('review-action-active');
        } else if (reviewLineIndex < reviewLineMoves.length) {
            showBtn.classList.add('review-action-hot');
        } else {
            showBtn.classList.add('review-action-muted');
        }
        return;
    }

    const target = entry || getCurrentReviewEntry();
    if (target && target.requiresSuggestion) {
        bestBtn.classList.add('review-action-hot');
        showBtn.classList.add('review-action-hot');
    }
}

async function getSuggestedMoveForReviewIndex(index) {
    if (!Number.isFinite(index) || index <= 0) return null;
    const sessionId = reviewAnalysisSession;
    if (reviewBestLineCache instanceof Map && reviewBestLineCache.has(index)) {
        const cachedLine = reviewBestLineCache.get(index);
        const resolvedLine = await Promise.resolve(cachedLine);
        const firstLineMove = Array.isArray(resolvedLine) && resolvedLine[0] ? cloneParsedMove(resolvedLine[0]) : null;
        if (firstLineMove) {
            if (reviewBestMoveCache instanceof Map) {
                reviewBestMoveCache.set(index, cloneParsedMove(firstLineMove));
            }
            return firstLineMove;
        }
    }
    if (reviewBestMoveCache instanceof Map && reviewBestMoveCache.has(index)) {
        const cached = reviewBestMoveCache.get(index);
        const resolved = await Promise.resolve(cached);
        return cloneParsedMove(resolved);
    }
    const before = reviewTimeline[index - 1];
    if (!before || !before.snapshot) return null;
    const pending = queueReviewEngineTask(async () => {
        const restore = captureCurrentSnapshot();
        let best = null;
        try {
            restoreSnapshotState(cloneSnapshotState(before.snapshot), { skipRender: true, skipMessages: true });
            best = await getBestMoveFromEngine(true);
        } catch (_) {
            best = null;
        } finally {
            restoreSnapshotState(restore, { skipRender: true, skipMessages: true });
        }
        return cloneParsedMove(best);
    });
    if (sessionId === reviewAnalysisSession && reviewBestMoveCache instanceof Map) {
        reviewBestMoveCache.set(index, pending);
    }
    const resolved = await pending;
    if (sessionId === reviewAnalysisSession && reviewBestMoveCache instanceof Map) {
        reviewBestMoveCache.set(index, cloneParsedMove(resolved));
    }
    return cloneParsedMove(resolved);
}

async function updateReviewGuidance(entry, idx) {
    resetHintHighlights();
    removeHintArrow();
    clearReviewMoveBadges();
    if (!entry) return null;
    drawReviewMoveBadge(entry);
    if (!entry.requiresSuggestion || bestPreviewActive || reviewRetryMode) return null;
    const suggestion = await getSuggestedMoveForReviewIndex(idx);
    if (idx !== reviewIndex) return null; // evita aplicar seta atrasada
    if (suggestion) {
        hintHighlights = [suggestion];
        applyHintHighlights();
        drawHintArrow(suggestion);
    }
    return suggestion || null;
}

function getSuggestedMoveTextForReviewIndex(index, suggestion) {
    if (!suggestion || !Number.isFinite(index) || index <= 0) return '';
    const before = Array.isArray(reviewTimeline) ? reviewTimeline[index - 1] : null;
    const snapshot = before && before.snapshot ? before.snapshot : reviewInitial;
    return formatMoveFromSnapshot(snapshot, suggestion);
}

function getSuggestedLineTextForReviewIndex(index, moves, maxPlies = 4) {
    if (!Array.isArray(moves) || !moves.length || !Number.isFinite(index) || index <= 0) return '';
    const before = Array.isArray(reviewTimeline) ? reviewTimeline[index - 1] : null;
    if (!before || !before.snapshot) return '';
    const restore = captureCurrentSnapshot();
    const originalMoves = reviewMoves;
    const sanitizedMoves = moves.slice(0, maxPlies).map(parseHistoryMove).filter(Boolean);
    if (!sanitizedMoves.length) return '';
    const sanMoves = [];
    try {
        restoreSnapshotState(cloneSnapshotState(before.snapshot), { skipRender: true, skipMessages: true });
        reviewMoves = sanitizedMoves;
        for (let i = 0; i < sanitizedMoves.length; i++) {
            const applied = applyReviewMoveInstant(sanitizedMoves[i], i);
            if (applied && applied.sanLike) {
                sanMoves.push(`${applied.sanLike}${applied.isCheckmate ? '#' : ''}`);
            }
        }
    } catch (_) {
        return '';
    } finally {
        reviewMoves = originalMoves;
        restoreSnapshotState(restore, { skipRender: true, skipMessages: true });
    }
    return sanMoves.join(', ');
}

function buildReviewAnnotation(idx, lastMove, previousMove, nextMove, suggestedMoveText = '', suggestedLineText = '') {
    if (!lastMove) return '';
    setReviewActionsEnabled(true);
    const classification = classifyReviewMove(lastMove, nextMove, idx);
    const moveText = lastMove.sanLike ? `${lastMove.sanLike}${lastMove.isCheckmate ? '#' : ''}` : '';
    const symbol = classification.symbol || '';
    if (classification.category === 'book') {
        const openingName = classification.openingName || 'Abertura de livro';
        return `${symbol} ${lastMove.color}: ${moveText}. Livro: ${openingName}.`;
    }
    if (classification.category === 'blunder') {
        const punishment = nextMove && nextMove.sanLike
            ? `${nextMove.sanLike}${nextMove.isCheckmate ? ' !! xeque-mate' : ''}`
            : 'uma continuacao forte do adversario';
        const lineHint = suggestedLineText ? ` Sequencia sugerida: ${suggestedLineText}.` : '';
        const bestHint = suggestedMoveText
            ? ` Melhor e ${suggestedMoveText} (clique em Melhor para ver a jogada).`
            : ' Clique em Melhor para ver a jogada.';
        return `${symbol} ${lastMove.color}: ${moveText}. Gafe: permitiu ${punishment}.${bestHint}${lineHint}`;
    }
    if (classification.requiresSuggestion) {
        const qualityName = classification.label || 'Ruim';
        const lineHint = suggestedLineText ? ` Sequencia sugerida: ${suggestedLineText}.` : '';
        const bestHint = suggestedMoveText
            ? ` Melhor e ${suggestedMoveText} (clique em Melhor para ver a jogada).`
            : ' Clique em Melhor para ver a jogada.';
        return `${symbol} ${lastMove.color}: ${moveText}. ${qualityName}.${bestHint}${lineHint}`;
    }
    if (classification.category === 'brilliant') {
        if (lastMove.isCheckmate) {
            return `${symbol} ${lastMove.color}: ${moveText}. Brilhante: xeque-mate imediato.`;
        }
        return `${symbol} ${lastMove.color}: ${moveText}. Brilhante.`;
    }
    if (classification.category === 'excellent' || classification.category === 'excellentThumb') {
        return `${symbol} ${lastMove.color}: ${moveText}. Excelente.`;
    }
    return '';
}

async function showReviewPosition(idx, withAnimation = false) {
    if (!reviewActive) return;
    if (!reviewShowing) {
        updateGameMessage('Clique em Mostrar para iniciar a revisão.');
        return;
    }
    if (!Array.isArray(reviewMoves) || reviewMoves.length === 0) {
        updateGameMessage('Sem lances para revisar.');
        return;
    }
    if (!reviewTimeline.length) {
        buildReviewTimeline();
    }
    if (!reviewTimeline.length) {
        updateGameMessage('Sem lances para revisar.');
        return;
    }
    const clamped = Math.max(0, Math.min(idx, reviewMoves.length));
    reviewIndex = clamped;
    const target = reviewTimeline[clamped];
    const previous = clamped > 0 ? reviewTimeline[clamped - 1] : null;

    if (withAnimation && previous && previous.snapshot && target && target.snapshot) {
        restoreSnapshotState(cloneSnapshotState(previous.snapshot), { skipMessages: true });
        renderBoard();
        const mvObj = parseHistoryMove(reviewMoves[clamped - 1]);
        if (mvObj && typeof animateAndApplyMove === 'function') {
            const piece = board?.[mvObj.from.row]?.[mvObj.from.col];
            if (piece !== undefined) {
                try {
                    await animateAndApplyMove({
                        from: { row: mvObj.from.row, col: mvObj.from.col },
                        to: { row: mvObj.to.row, col: mvObj.to.col },
                        piece,
                        promotion: mvObj.promotion || null
                    }, { actor: 'analysis', duration: 220, easing: 'ease-out', skipHistory: true, skipTurnSwitch: true, skipRecord: true });
                } catch (_) {
                    applyReviewMoveInstant(mvObj, clamped - 1);
                }
            }
        }
    }

    if (target && target.snapshot) {
        restoreSnapshotState(cloneSnapshotState(target.snapshot));
    }

    const status = document.getElementById('reviewStatus');
    if (status && target) {
        status.textContent = target.statusLabel || (clamped === 0 ? 'Início da partida' : `Lance ${clamped} de ${reviewMoves.length}`);
    }
    renderReviewMoveList(reviewIndex);
    updateReviewActionCtas(target);
    const next = clamped < reviewTimeline.length - 1 ? reviewTimeline[clamped + 1] : null;
    const suggestion = await updateReviewGuidance(target, clamped);
    const suggestedMoveText = suggestion ? getSuggestedMoveTextForReviewIndex(clamped, suggestion) : '';
    const suggestedLineText = (clamped === reviewLineForIndex && Array.isArray(reviewLineMoves) && reviewLineMoves.length)
        ? getSuggestedLineTextForReviewIndex(clamped, reviewLineMoves)
        : '';
    const annotation = target
        ? buildReviewAnnotation(
            clamped,
            target.lastMove,
            previous ? previous.lastMove : null,
            next ? next.lastMove : null,
            suggestedMoveText,
            suggestedLineText
        )
        : '';
    if (target) target.annotation = annotation;
    const commentEl = document.getElementById('reviewComment');
    if (commentEl) commentEl.textContent = annotation;
    const commentModal = document.getElementById('reviewCommentModal');
    if (commentModal) commentModal.textContent = annotation;
}

function enterReviewMode() {
    if (reviewToggleBlocked) return;
    if (!Array.isArray(window.moveHistory) || window.moveHistory.length === 0) {
        updateGameMessage('Sem lances para revisar.');
        return;
    }
    reviewBaseline = captureCurrentSnapshot();
    reviewActive = true;
    reviewShowing = false;
    reviewRetryMode = false;
    bestPreviewActive = false;
    reviewLineMoves = [];
    reviewLineIndex = 0;
    reviewLineExpanded = false;
    reviewLineForIndex = -1;
    reviewLinePlaybackSnapshot = null;
    reviewLinePlaybackSnapshot = null;
    reviewShowBaseline = null;
    reviewShowDefaultLabel = true;
    reviewMoves = window.moveHistory.slice();
    reviewIndex = 0;
    reviewBestMoveCache = new Map();
    reviewBestLineCache = new Map();
    reviewAnalysisSession += 1;
    reviewRetryBaseline = null;
    reviewRetryAnchorIndex = 0;
    resetHintHighlights();
    removeHintArrow();
    clearReviewMoveBadges();
    if (!reviewInitial) {
        reviewInitial = captureCurrentSnapshot();
    }
    if (reviewInitial) {
        restoreSnapshotState({ ...reviewInitial, gameOver: false });
        renderBoard();
    }
    buildReviewTimeline();
    setReviewPanelVisible(true);
    renderReviewMoveList(reviewIndex);
    hideReviewPrompt();
    reviewShowing = true;
    reviewShowBaseline = captureCurrentSnapshot();
    setHintLabel();
    setReviewActionsEnabled(true);
    updateReviewActionVisibility();
    const showBtn = document.getElementById('showButton');
    if (showBtn) showBtn.textContent = 'Mostrar';
    const ribbon = document.getElementById('reviewRibbon');
    if (ribbon) {
        ribbon.textContent = '';
        ribbon.classList.add('hidden');
    }
    showReviewPosition(0);
    updateGameMessage('Revisão ativa. Use Voltar/Próximo para navegar.');
}

function exitReviewMode() {
    if (!reviewActive) return;
    reviewActive = false;
    reviewShowing = false;
    reviewIndex = 0;
    reviewRetryMode = false;
    bestPreviewActive = false;
    reviewLineMoves = [];
    reviewLineIndex = 0;
    reviewLineExpanded = false;
    reviewLineForIndex = -1;
    reviewShowBaseline = null;
    reviewRetryBaseline = null;
    reviewRetryAnchorIndex = 0;
    reviewAnalysisSession += 1;
    if (reviewBaseline) {
        restoreSnapshotState({
            ...reviewBaseline,
            gameOver: reviewBaseline.gameOver
        });
        renderBoard();
    }
    setHintLabel();
    setReviewActionsEnabled(false);
    updateReviewActionVisibility();
    const commentEl = document.getElementById('reviewComment');
    if (commentEl) commentEl.textContent = '';
    const ribbon = document.getElementById('reviewRibbon');
    if (ribbon) {
        ribbon.textContent = '';
        ribbon.classList.add('hidden');
    }
    const showBtn = document.getElementById('showButton');
    if (showBtn) showBtn.textContent = 'Mostrar';
    setReviewPanelVisible(false);
    renderReviewMoveList(0);
    resetHintHighlights();
    removeHintArrow();
    clearReviewMoveBadges();
}

async function toggleReviewShow() {
    if (!reviewActive) return;
    if (reviewShowing) {
        // ocultar
        reviewShowing = false;
        reviewRetryMode = false;
        bestPreviewActive = false;
        const currentEntry = Array.isArray(reviewTimeline) ? reviewTimeline[Math.max(0, Math.min(reviewIndex, reviewTimeline.length - 1))] : null;
        if (currentEntry && currentEntry.snapshot) {
            restoreSnapshotState(cloneSnapshotState(currentEntry.snapshot));
        } else if (reviewShowBaseline) {
            restoreSnapshotState({ ...reviewShowBaseline, gameOver: false });
        } else if (reviewInitial) {
            restoreSnapshotState({ ...reviewInitial, gameOver: false });
        }
        renderBoard();
        setHintLabel();
        renderReviewMoveList(reviewIndex);
        const ribbon = document.getElementById('reviewRibbon');
        if (ribbon) {
            ribbon.textContent = '';
            ribbon.classList.add('hidden');
        }
        const showBtn = document.getElementById('showButton');
        if (showBtn) showBtn.textContent = 'Mostrar';
    } else {
        // mostrar a partir do início
        reviewShowing = true;
        reviewRetryMode = false;
        reviewShowDefaultLabel = false;
        const hasLine = Array.isArray(reviewLineMoves) && reviewLineMoves.length > 0;
        if (hasLine) {
            reviewShowBaseline = bestBaseline ? { ...bestBaseline } : captureCurrentSnapshot();
            if (reviewShowBaseline) {
                restoreSnapshotState({ ...reviewShowBaseline, gameOver: false });
                renderBoard();
            }
            bestPreviewActive = false;
            const startIdx = Math.max(0, reviewLineIndex - 1);
            await applyLineStep(startIdx);
        } else {
            if (!reviewTimeline.length) buildReviewTimeline();
            const targetIdx = Math.max(0, Math.min(reviewIndex, reviewMoves.length));
            await showReviewPosition(targetIdx);
        }
        setHintLabel();
        const showBtn = document.getElementById('showButton');
        if (showBtn) showBtn.textContent = 'Ocultar';
    }
}

function setHintLabel() {
    const hintButton = document.getElementById('hintButton');
    if (!hintButton) return;
    if (reviewActive) {
        hintButton.textContent = reviewRetryMode ? 'Dica' : 'Tentar novamente';
        hintButton.disabled = false;
    } else {
        hintButton.textContent = 'Dica';
        hintButton.disabled = false;
    }
    const showBtn = document.getElementById('showButton');
    if (showBtn) {
        if (bestPreviewActive && reviewLineExpanded) {
            showBtn.textContent = 'Ocultar';
        } else {
            showBtn.textContent = 'Mostrar';
        }
    }
}

function updateReviewActionVisibility() {
    const actions = document.getElementById('reviewActions');
    if (!actions) return;
    actions.classList.toggle('hidden', !reviewActive);
}

function setReviewActionsEnabled(enabled) {
    reviewActionsEnabled = !!enabled;
    const showBtn = document.getElementById('showButton');
    const bestBtn = document.getElementById('bestButton');
    if (showBtn) showBtn.disabled = !reviewActionsEnabled;
    if (bestBtn) bestBtn.disabled = !reviewActionsEnabled;
    document.querySelectorAll('[data-review-nav]').forEach(btn => {
        btn.disabled = !reviewActionsEnabled;
    });
    updateReviewActionCtas(getCurrentReviewEntry());
}

async function applyLineStep(idx) {
    if (!Array.isArray(reviewLineMoves) || !reviewLineMoves[idx]) return;
    clearReviewMoveBadges();
    resetHintHighlights();
    removeHintArrow();
    const sequentialAdvance = bestPreviewActive && reviewLineIndex === idx && !!reviewLinePlaybackSnapshot;
    const originalMoves = reviewMoves;
    const originalHistory = Array.isArray(moveHistory) ? moveHistory.slice() : [];
    let needsRender = false;
    reviewMoves = reviewLineMoves;
    if (sequentialAdvance) {
        const mv = reviewLineMoves[idx];
        let animated = false;
        try {
            await animateAndApplyMove({ from: mv.from, to: mv.to, piece: board[mv.from.row][mv.from.col], promotion: mv.promotion || null }, { actor: 'analysis', duration: BEST_LINE_ANIMATION_DURATION, easing: 'ease-out', skipAnimation: false, skipRecord: true, skipHistory: true, skipTurnSwitch: true });
            animated = true;
        } catch (_) {
            applyReviewMoveInstant(mv, idx);
            needsRender = true;
        }
        if (animated) {
            advanceTurnNoAI();
        }
    } else {
        const base = reviewShowBaseline || bestBaseline;
        if (base) {
            restoreSnapshotState({ ...base, gameOver: false });
            needsRender = true;
        }
        const duration = bestPreviewActive ? BEST_LINE_ANIMATION_DURATION : 220;
        for (let i = 0; i <= idx; i++) {
            const mv = reviewLineMoves[i];
            if (!mv) continue;
            if (i === idx && typeof animateAndApplyMove === 'function') {
                let animated = false;
                try {
                    await animateAndApplyMove({ from: mv.from, to: mv.to, piece: board[mv.from.row][mv.from.col], promotion: mv.promotion || null }, { actor: 'analysis', duration, easing: 'ease-out', skipAnimation: false, skipRecord: true, skipHistory: true, skipTurnSwitch: true });
                    animated = true;
                } catch (_) {
                    applyReviewMoveInstant(mv, i);
                }
                if (animated) {
                    advanceTurnNoAI();
                }
            } else {
                applyReviewMoveInstant(mv, i);
            }
        }
        needsRender = true;
    }
    if (needsRender) {
        renderBoard();
    }
    reviewMoves = originalMoves;
    moveHistory = originalHistory.slice();
    window.moveHistory = moveHistory.slice();
    reviewLineIndex = idx + 1;
    reviewLinePlaybackSnapshot = captureCurrentSnapshot();
    setHintLabel();
    updateReviewActionCtas(getCurrentReviewEntry());
}

/** Mostra a posição da linha "Melhor" no passo stepIndex (0 = só baseline, 1 = baseline + 1º lance, etc.). */
function showBestLineAtStep(stepIndex) {
    const base = reviewShowBaseline || bestBaseline;
    if (!base || !Array.isArray(reviewLineMoves)) return;
    clearReviewMoveBadges();
    resetHintHighlights();
    removeHintArrow();
    restoreSnapshotState({ ...base, gameOver: false });
    const originalMoves = reviewMoves;
    const originalHistory = Array.isArray(moveHistory) ? moveHistory.slice() : [];
    reviewMoves = reviewLineMoves;
    for (let i = 0; i < stepIndex && reviewLineMoves[i]; i++) {
        applyReviewMoveInstant(reviewLineMoves[i], i);
    }
    reviewMoves = originalMoves;
    moveHistory = originalHistory.slice();
    window.moveHistory = moveHistory.slice();
    reviewLineIndex = stepIndex;
    renderBoard();
    reviewLinePlaybackSnapshot = captureCurrentSnapshot();
    setHintLabel();
    updateReviewActionCtas(getCurrentReviewEntry());
}

/** Sai da demonstração da linha "Melhor" e volta à posição normal da revisão no lance atual. */
function exitBestLineDemo() {
    if (!bestPreviewActive && !reviewRetryMode) return;
    reviewLinePlaybackSnapshot = null;
    if (reviewRetryMode) {
        reviewRetryMode = false;
        if (reviewRetryBaseline && Number.isFinite(reviewRetryAnchorIndex)) {
            reviewIndex = Math.max(0, Math.min(reviewRetryAnchorIndex, reviewMoves.length));
        }
        const entryFromRetry = getCurrentReviewEntry();
        if (entryFromRetry && entryFromRetry.snapshot) {
            restoreSnapshotState(cloneSnapshotState(entryFromRetry.snapshot));
        }
        reviewRetryBaseline = null;
        reviewRetryAnchorIndex = 0;
        clearReviewMoveBadges();
        renderReviewMoveList(reviewIndex);
        updateReviewGuidance(entryFromRetry, reviewIndex).catch(() => {});
        setHintLabel();
        updateReviewActionCtas(getCurrentReviewEntry());
        updateGameMessage('Revisão ativa. Use Voltar/Próximo para navegar.');
        return;
    }
    bestPreviewActive = false;
    reviewLineExpanded = false;
    reviewLineForIndex = -1;
    const entry = Array.isArray(reviewTimeline) ? reviewTimeline[Math.max(0, Math.min(reviewIndex, reviewTimeline.length - 1))] : null;
    if (entry && entry.snapshot) {
        restoreSnapshotState(cloneSnapshotState(entry.snapshot));
    }
    reviewShowing = true;
    reviewShowDefaultLabel = false;
    reviewShowBaseline = captureCurrentSnapshot();
    renderReviewMoveList(reviewIndex);
    updateReviewGuidance(entry, reviewIndex).catch(() => {});
    setHintLabel();
    updateReviewActionCtas(entry);
    updateGameMessage('Revisão ativa. Use Voltar/Próximo para navegar.');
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
        removeHintArrow();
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
        updateTurnMessage();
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
        removeHintArrow();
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

function restoreSnapshotState(previous, opts = {}) {
    const skipRender = !!opts.skipRender;
    const skipMessages = !!opts.skipMessages;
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

    if (!skipRender) {
        renderBoard();
    }
    const modal = document.getElementById('promotion-modal');
    if (modal && !promotionPending) {
        modal.style.display = 'none';
    }
    if (!skipMessages) {
        announceCheck(currentTurn === 'white' ? 'black' : 'white');
        updateTurnMessage();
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
    board = [];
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
    updateTurnMessage();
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
