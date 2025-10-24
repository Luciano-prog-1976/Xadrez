// Em peoes.js

function isLegalPawnMove(piece, fromRow, fromCol, toRow, toCol, boardState) {
    const direction = piece === 'P' ? -1 : 1;
    const pieceAtDestination = boardState[toRow][toCol];

    // --- Movimento de Avanço ---
    if (fromCol === toCol && pieceAtDestination === undefined) {
        // Movimento simples de uma casa
        if (toRow === fromRow + direction) {
            return true;
        }
        // Movimento duplo inicial
        const isInitialRow = (piece === 'P' && fromRow === 6) || (piece === 'p' && fromRow === 1);
        if (isInitialRow && toRow === fromRow + 2 * direction) {
            // Verifica se o caminho está livre
            if (boardState[fromRow + direction][fromCol] === undefined) {
                return true;
            }
        }
    }

    // --- Movimento de Captura ---
    if (Math.abs(fromCol - toCol) === 1 && toRow === fromRow + direction) {
        // 1. Captura Padrão (na diagonal, para uma casa com inimigo)
        if (pieceAtDestination !== undefined && adversario(piece, pieceAtDestination)) {
            return true;
        }
        
        // 2. Captura En Passant
        // O movimento deve ser para a casa 'enPassantTarget' E essa casa deve estar vazia.
        if (enPassantTarget && toRow === enPassantTarget.row && toCol === enPassantTarget.col && pieceAtDestination === undefined) {
            return true;
        }
    }

    return false;
}

   

function isAttackedByPawn(kingRow, kingCol, boardState) {
    // Peões atacam nas diagonais
    // Para peões brancos, eles atacam para a esquerda ou direita da linha acima
    // Para peões pretos, eles atacam para a esquerda ou direita da linha abaixo
    // Ajuste as condições para peões brancos e pretos
    if (boardState[kingRow + 1] && boardState[kingRow + 1][kingCol - 1] === 'p') {  // Peão preto ataca
        return true;
    }
    if (boardState[kingRow + 1] && boardState[kingRow + 1][kingCol + 1] === 'p') {  // Peão preto ataca
        return true;
    }
    if (boardState[kingRow - 1] && boardState[kingRow - 1][kingCol - 1] === 'P') {  // Peão branco ataca
        return true;
    }
    if (boardState[kingRow - 1] && boardState[kingRow - 1][kingCol + 1] === 'P') {  // Peão branco ataca
        return true;
    }

    return false;
}
