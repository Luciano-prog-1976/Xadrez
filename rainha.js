function isLegalQueenMove(piece, fromRow, fromCol, toRow, toCol, boardState) {
    // rainha se move como o bispo ou a torre
    if (isLegalBishopMove(piece, fromRow, fromCol, toRow, toCol, boardState) || 
        isLegalRookMove(piece, fromRow, fromCol, toRow, toCol, boardState)) {
        // As funções isLegalBishopMove e isLegalRookMove já verificam se o caminho está livre
        // e se o destino é válido, então não precisamos verificar novamente aqui
        return true;
    }
    return false;
}