function isLegalBishopMove(piece, fromRow, fromCol, toRow, toCol, boardState) {
    // O bispo se move nas diagonais
    const rowDiff = Math.abs(toRow - fromRow);
    const colDiff = Math.abs(toCol - fromCol);
    
    // Verifica se o movimento é diagonal (diferença de linhas igual à diferença de colunas)
    if (rowDiff === colDiff && rowDiff > 0) {
        if (isPathClear(fromRow, fromCol, toRow, toCol, boardState)) {
            // Verifica se a célula de destino está vazia ou contém uma peça adversária
            const pieceAtDestination = boardState[toRow][toCol];
            return pieceAtDestination === undefined || adversario(piece, pieceAtDestination);
        }
    }
    return false;
}

function isAttackedByBishopOrQueen(kingRow, kingCol, boardState) {
    // Verifica as 4 direções diagonais para bispo ou rainha
    const directions = [
        [-1, -1], [-1, 1], [1, -1], [1, 1]  // Movimentos diagonais
    ];

    for (let direction of directions) {
        let row = kingRow + direction[0];
        let col = kingCol + direction[1];
        
        while (row >= 0 && row < 8 && col >= 0 && col < 8) {
            const piece = boardState[row][col];
            if (piece !== undefined) {
                if ((piece === 'b' || piece === 'B') || (piece === 'q' || piece === 'Q')) {
                    return true;
                }
                break; // Se encontrar qualquer outra peça, interrompe a busca
            }
            row += direction[0];
            col += direction[1];
        }
    }
    return false;
}