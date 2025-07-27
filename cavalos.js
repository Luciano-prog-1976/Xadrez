function isLegalKnightMove(piece, fromRow, fromCol, toRow, toCol) {
    // Verifica se a peça é um cavalo (caso sensível)
    if (piece.toUpperCase() !== 'N') {
        return false;  // Se não for cavalo, retorna falso
    }

    // Verifica se o movimento é em um padrão de "L"
    const rowDiff = Math.abs(toRow - fromRow);
    const colDiff = Math.abs(toCol - fromCol);

    // O cavalo move em "L": 2 casas em uma direção e 1 casa na outra
    return (rowDiff === 2 && colDiff === 1) || (rowDiff === 1 && colDiff === 2);
}

function isAttackedByKnight(kingRow, kingCol) {
    const knightMoves = [
        [-2, -1], [-2, 1], [2, -1], [2, 1],
        [-1, -2], [-1, 2], [1, -2], [1, 2]
    ];

    // Obtém a peça do rei para determinar sua cor
    const kingPiece = board[kingRow][kingCol]; // 'K' (branco) ou 'k' (preto)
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
        
        if (board[newRow] && board[newRow][newCol] === enemyKnight) {
            return true;
        }
    }
    return false;
}
