function isLegalKnightMove(piece, fromRow, fromCol, toRow, toCol, boardState) {
    const rowDiff = Math.abs(toRow - fromRow);
    const colDiff = Math.abs(toCol - fromCol);

    // 1. Primeiro, verifica se o movimento tem o formato de "L"
    const isLShape = (rowDiff === 2 && colDiff === 1) || (rowDiff === 1 && colDiff === 2);

    if (!isLShape) {
        return false; // Se não for um movimento em L, já é inválido.
    }

    // 2. Agora, verifica o que há na casa de destino
    const destinationPiece = boardState[toRow][toCol];

    // O movimento é válido se a casa de destino estiver vazia (undefined)...
    if (destinationPiece === undefined) {
        return true;
    }

    // ...ou se contiver uma peça adversária.
    // Usamos a função 'adversario' que você já tem!
    if (adversario(piece, destinationPiece)) {
        return true;
    }

    // 3. Se nenhuma das condições acima for verdadeira, significa que a
    // casa de destino tem uma peça amiga, então o movimento é ILEGAL.
    return false;
}

function isAttackedByKnight(kingRow, kingCol, boardState) {
    const knightMoves = [
        [-2, -1], [-2, 1], [2, -1], [2, 1],
        [-1, -2], [-1, 2], [1, -2], [1, 2]
    ];

    // Obtém a peça do rei para determinar sua cor
    const kingPiece = boardState[kingRow][kingCol]; // 'K' (branco) ou 'k' (preto)
    let enemyKnight;
    if (kingPiece === kingPiece.toUpperCase()) {
        // Se o rei é branco, os inimigos serão pretos (minúsculas)
        enemyKnight = 'n';
    } else {
        // Se o rei é preto, os inimigos serão brancos (maiúsculas)
        enemyKnight = 'N';
    }
    
    // Verifica cada posição que o cavalo pode atacar
    for (let move of knightMoves) {
        const newRow = kingRow + move[0];
        const newCol = kingCol + move[1];
        
        if (boardState[newRow] && boardState[newRow][newCol] === enemyKnight) {
            return true;
        }
    }
    return false;
}
