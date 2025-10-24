function isLegalRookMove(piece, fromRow, fromCol, toRow, toCol, boardState) {
    // A torre move-se horizontal ou verticalmente
    if (fromRow === toRow || fromCol === toCol) {
        // Verifica se não há peças bloqueando o caminho
        if (isPathClear(fromRow, fromCol, toRow, toCol, boardState)) {
            // Verifica se a célula de destino está vazia ou contém uma peça adversária
            const pieceAtDestination = boardState[toRow][toCol];
            return pieceAtDestination === undefined || adversario(piece, pieceAtDestination);
        }
    }

    return false;
}

function isPathClear(fromRow, fromCol, toRow, toCol, boardState) {
    // Verifica se não há peças no caminho entre a posição de origem e a posição de destino
    const rowStep = (fromRow === toRow) ? 0 : (toRow > fromRow) ? 1 : -1;
    const colStep = (fromCol === toCol) ? 0 : (toCol > fromCol) ? 1 : -1;

    let currentRow = fromRow + rowStep;
    let currentCol = fromCol + colStep;

    while (currentRow !== toRow || currentCol !== toCol) {
        if (boardState[currentRow][currentCol] !== undefined) {
            // Há uma peça no caminho
            return false;
        }
        currentRow += rowStep;
        currentCol += colStep;
    }

    // Não há peças no caminho
    return true;
}

function isAttackedByRookOrQueen(kingRow, kingCol, boardState) {
    // Verifica as 4 direções (cima, baixo, esquerda, direita) para torre ou rainha
    const directions = [
        [-1, 0], [1, 0], [0, -1], [0, 1]  // Movimentos verticais e horizontais
    ];

    for (let direction of directions) {
        let row = kingRow + direction[0];
        let col = kingCol + direction[1];
        
        while (row >= 0 && row < 8 && col >= 0 && col < 8) {
            const piece = boardState[row][col];
            if (piece !== undefined) {
                if ((piece === 'r' || piece === 'R') || (piece === 'q' || piece === 'Q')) {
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
