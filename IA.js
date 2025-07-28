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


/**
 * Executa a jogada do computador (Nível 1: Aleatório).
 */
function makeComputerMove() {
    // É uma boa prática verificar novamente se é o turno da IA
    if (gameOver || currentTurn !== 'black') return;

    console.log("IA (preto) está 'pensando'...");

    const allMoves = generateAllLegalMoves('black', board);

    if (allMoves.length === 0) {
        // Se não há movimentos, o jogo acabou.
        // A lógica de xeque-mate ou empate já deve ter sido tratada.
        console.log("Fim de jogo! A IA não tem movimentos.");
        return;
    }

    // Escolhe um movimento aleatório da lista de movimentos legais
    const randomMove = allMoves[Math.floor(Math.random() * allMoves.length)];

    console.log("IA escolheu o movimento:", randomMove);

    // Executa o movimento escolhido no tabuleiro principal
    board[randomMove.to.row][randomMove.to.col] = randomMove.piece;
    board[randomMove.from.row][randomMove.from.col] = undefined;

    // ----- Finaliza o turno da IA -----
    
    // Atualiza a visualização do tabuleiro
    renderBoard();

    // Passa o turno de volta para o jogador humano
    currentTurn = 'white';

    // Atualiza a mensagem para o jogador
    updateGameMessage("Sua vez (Brancas)");
    
    // Anuncia se o rei do jogador ficou em xeque
    announceCheck(); // Esta função precisa ser ajustada para checar o rei branco
}