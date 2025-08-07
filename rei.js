// Dentro de rei.js

function isLegalKingMove(piece, fromRow, fromCol, toRow, toCol, boardState) {
    const rowDiff = Math.abs(toRow - fromRow);
    const colDiff = Math.abs(toCol - fromCol);

    // 1. Verifica se o movimento é de uma casa em qualquer direção
    if (rowDiff <= 1 && colDiff <= 1) {
        const destinationPiece = boardState[toRow][toCol];
        // O rei pode se mover para uma casa vazia ou capturar um adversário.
        // A checagem de segurança (se a casa de destino está sob ataque)
        // será feita pela função isMoveSafe.
        return destinationPiece === undefined || adversario(piece, destinationPiece);
    }

    // 2. Verifica se é um movimento de roque (duas casas)
    if (rowDiff === 0 && colDiff === 2) {
        // A lógica detalhada do roque é tratada na função separada.
        return isLegalCastleMove(piece, fromRow, fromCol, toRow, toCol, boardState);
    }

    // Se não for nenhum dos acima, o movimento é ilegal
    return false;
}

function isPathSafeForKing(positions, kingPiece, boardState) {
    for (let pos of positions) {
        if (isKingUnderAttack(pos.row, pos.col, kingPiece, boardState)) {
            console.log("Rei está sob ataque em:", pos.row, pos.col);
            return false;
        }
    }
    return true;
}

function isLegalCastleMove(piece, fromRow, fromCol, toRow, toCol, boardState) {
    // Se o rei já se moveu, o roque não é permitido
    if(piece === 'K' && whiteKingMoved) return false;
    if(piece === 'k' && blackKingMoved) return false;

    // Para roque curto
    if (toCol === fromCol + 2 && fromRow === toRow) {
        // Verifica a torre na posição esperada e se ela se moveu
        if(piece ==='K' && whiteRookMovedRight) return false;
        if(piece ==='k' && blackRookMovedRight) return false;
        if (boardState[fromRow][7] === 'R' || boardState[fromRow][7] === 'r') {
            if (isPathClear(fromRow, fromCol, toRow, toCol, boardState)) {
                // Verifica se as casas pelas quais o rei passa estão seguras:
                // Por exemplo, para roque curto, verifica [fromRow, fromCol], [fromRow, fromCol+1] e [fromRow, fromCol+2]
                if (isPathSafeForKing([
                        { row: fromRow, col: fromCol },
                        { row: fromRow, col: fromCol + 1 },
                        { row: fromRow, col: fromCol + 2 }
                    ], piece, boardState)) {
                    return true;
                }
            }
        }
    }
    // Para roque longo
    if (toCol === fromCol - 2 && fromRow === toRow) {
        if(piece === 'K' && whiteRookMovedLeft) return false;
        if(piece === 'k' && blackRookMovedLeft) return false;
        if (boardState[fromRow][0] === 'R' || boardState[fromRow][0] === 'r') {
            if (isPathClear(fromRow, fromCol, toRow, toCol, boardState)) {
                // Para roque longo, verifica [fromRow, fromCol], [fromRow, fromCol-1] e [fromRow, fromCol-2]
                if (isPathSafeForKing([
                        { row: fromRow, col: fromCol },
                        { row: fromRow, col: fromCol - 1 },
                        { row: fromRow, col: fromCol - 2 }
                    ], piece, boardState)) {
                    return true;
                }
            }
        }
    }
    return false;
}

function isFriendly(piece, color) {
    if (!piece) return false;

    const isWhitePiece = piece === piece.toUpperCase();

    if (color === 'white') {
        return isWhitePiece;
    } else {
        return !isWhitePiece;
    }
}

function isEnemy(kingPiece, attacker) {
    // Se o rei é branco (representado por letra maiúscula), então o atacante deve ser minúsculo (preto)
    // Se o rei é preto (letra minúscula), o atacante deve ser maiúsculo (branco)
    if (!attacker) return false; // Se não houver peça, retorna false

    if (kingPiece === kingPiece.toUpperCase()) {
        return attacker === attacker.toLowerCase();
    } else {
        return attacker === attacker.toUpperCase();
    }
}



function isKingUnderAttack(kingRow, kingCol, kingPiece, boardState) {  
    // Se kingPiece não foi fornecido, pega do tabuleiro
    if (!kingPiece && boardState[kingRow] && boardState[kingRow][kingCol]) {
        kingPiece = boardState[kingRow][kingCol];
    }
    if (!kingPiece) {
        return false;
    }

    // Verifica ataques por peões
    // Peões brancos (P) atacam para cima (linha menor), peões pretos (p) atacam para baixo (linha maior)
    if (kingPiece === kingPiece.toUpperCase()) { // Rei branco
        // Verifica ataques de peões pretos (que vêm de cima)
        if (kingRow > 0) {
            if (kingCol > 0 && boardState[kingRow - 1][kingCol - 1] === 'p') return true;
            if (kingCol < 7 && boardState[kingRow - 1][kingCol + 1] === 'p') return true;
        }
    } else { // Rei preto
        // Verifica ataques de peões brancos (que vêm de baixo)
        if (kingRow < 7) {
            if (kingCol > 0 && boardState[kingRow + 1][kingCol - 1] === 'P') return true;
            if (kingCol < 7 && boardState[kingRow + 1][kingCol + 1] === 'P') return true;
        }
    }

    // Verifica ataques por cavalos
    const knightMoves = [
        [-2, -1], [-2, 1], [2, -1], [2, 1],
        [-1, -2], [-1, 2], [1, -2], [1, 2]
    ];

    for (let move of knightMoves) {
        const newRow = kingRow + move[0];
        const newCol = kingCol + move[1];
        if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
            const attacker = boardState[newRow][newCol];
            if ((attacker === 'n' || attacker === 'N') && isEnemy(kingPiece, attacker)) {
                return true;
            }
        }
    }

    // Verifica ataques horizontais e verticais (torres e rainhas)
    const directionsRH = [
        [-1, 0], [1, 0], [0, -1], [0, 1]
    ];
    for (let direction of directionsRH) {
        let r = kingRow + direction[0];
        let c = kingCol + direction[1];
        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
            const attacker = boardState[r][c];
            if (attacker !== undefined) {
                if (isEnemy(kingPiece, attacker)) {
                    if (attacker.toLowerCase() === 'r' || attacker.toLowerCase() === 'q') {
                        return true;
                    }
                }
                break; // Para quando encontra qualquer peça
            }
            r += direction[0];
            c += direction[1];
        }
    }

    // Verifica ataques diagonais (bispos e rainhas)
    const directionsDiag = [
        [-1, -1], [-1, 1], [1, -1], [1, 1]
    ];
    for (let direction of directionsDiag) {
        let r = kingRow + direction[0];
        let c = kingCol + direction[1];
        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
            const attacker = boardState[r][c];
            if (attacker !== undefined) {
                if (isEnemy(kingPiece, attacker)) {
                    if (attacker.toLowerCase() === 'b' || attacker.toLowerCase() === 'q') {
                        return true;
                    }
                }
                break; // Para quando encontra qualquer peça
            }
            r += direction[0];
            c += direction[1];
        }
    }

    // Para o rei adversário:
    const kingMoves = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1], [0, 1],
        [1, -1], [1, 0], [1, 1]
    ];

    for (let move of kingMoves) {
        const newRow = kingRow + move[0];
        const newCol = kingCol + move[1];
        if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
            const attacker = boardState[newRow][newCol];
            if (attacker && attacker.toLowerCase() === 'k' && isEnemy(kingPiece, attacker)) {
                return true;
            }
        }
    }

    return false;
}

function isAttackedByKing(kingRow, kingCol, boardState) {
    const kingMoves = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1],          [0, 1],
        [1, -1], [1, 0], [1, 1]
    ];
    for (let move of kingMoves) {
        const newRow = kingRow + move[0];
        const newCol = kingCol + move[1];
        
        if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
            const piece = boardState[newRow][newCol];
            if (piece && piece.toLowerCase() === 'k') {
                return true;
            }
        }
    }
    return false;
}


// Dentro de rei.js

function isCheckmate(color) {
    const kingPos = findKing(color, board);
    if (!kingPos) {
        return false; // Não há rei, não há xeque-mate.
    }

    // 1. Para ser xeque-mate, o rei DEVE estar em xeque.
    if (!isKingUnderAttack(kingPos.row, kingPos.col, board[kingPos.row][kingPos.col]), board) {
        return false;
    }

    // 2. Se existir PELO MENOS UM movimento legal para o jogador, NÃO é xeque-mate.
    //    Usamos a mesma função que a IA usa para encontrar seus movimentos!
    const allLegalMoves = generateAllLegalMoves(color, board);

    if (allLegalMoves.length > 0) {
        // O jogador tem pelo menos uma forma de sair do xeque (movendo o rei,
        // bloqueando ou capturando), então não é mate.
        return false;
    }

    // 3. Se o rei está em xeque E não há nenhum movimento legal, ENTÃO é xeque-mate.
    const winner = color === 'white' ? 'black' : 'white';
    const winnerName = winner === 'white' ? 'Brancas' : 'Pretas';
    updateGameMessage(`${winnerName} vencem por Xeque-mate!`, 'win');
    gameOver = true;

    return true;
}

