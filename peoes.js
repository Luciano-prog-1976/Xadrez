function isLegalPawnMove(piece, fromRow, fromCol, toRow, toCol, boardState) {
    // Determina a direção do movimento com base na cor da peça
    const direction = piece === 'P' ? -1 : 1;
    const pieceAtDestination = boardState[toRow][toCol];

    // --- Verificação de Movimentos ---

    // 1. Movimento de avanço (para uma casa vazia)
    if (fromCol === toCol && pieceAtDestination === undefined) {
        // Movimento de uma casa
        if (toRow === fromRow + direction) {
            return true;
        }
        // Movimento inicial de duas casas
        const isInitialRow = (piece === 'P' && fromRow === 6) || (piece === 'p' && fromRow === 1);
        if (isInitialRow && toRow === fromRow + 2 * direction) {
            // Verifica se o caminho está livre (a casa diretamente à frente)
            if (boardState[fromRow + direction][fromCol] === undefined) {
                return true;
            }
        }
    }

    // 2. Movimento de Captura (diagonal)
    if (Math.abs(fromCol - toCol) === 1 && toRow === fromRow + direction) {
        // Captura padrão (deve haver uma peça inimiga no destino)
        if (pieceAtDestination !== undefined && adversario(piece, pieceAtDestination)) {
            return true;
        }
        // Captura en passant (o destino é a casa alvo e está vazia)
        if (enPassantTarget && toRow === enPassantTarget.row && toCol === enPassantTarget.col) {
            return true;
        }
    }

    // Se nenhuma das condições acima for atendida, o movimento é ilegal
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
