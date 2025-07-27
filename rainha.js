function isLegalQueenMove(piece, fromRow, fromCol, toRow, toCol) {
    // rainha se move como o bispo ou a torre
    if (isLegalBishopMove(piece, fromRow, fromCol, toRow, toCol) || 
        isLegalRookMove(piece, fromRow, fromCol, toRow, toCol)) {
        // As funções isLegalBishopMove e isLegalRookMove já verificam se o caminho está livre
        // e se o destino é válido, então não precisamos verificar novamente aqui
        return true;
    }
    return false;
}