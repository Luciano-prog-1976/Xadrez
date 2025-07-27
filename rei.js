function isLegalKingMove(piece, fromRow, fromCol, toRow, toCol) {
    // O rei se move uma casa em qualquer direção (horizontal, vertical ou diagonal)
    const rowDiff = Math.abs(toRow - fromRow);
    const colDiff = Math.abs(toCol - fromCol);

    // Verifica se o movimento é válido (uma casa em qualquer direção)
    if (rowDiff <= 1 && colDiff <= 1) {
        const pieceAtDestination = board[toRow][toCol];

        // Verifica se a posição de destino não tem peça própria
        if (pieceAtDestination === undefined || adversario(piece, pieceAtDestination)) {
            // Simula o movimento para verificar se o rei ficaria em xeque
            const originalPiece = board[toRow][toCol];
            board[toRow][toCol] = piece;
            board[fromRow][fromCol] = undefined;
            
            // Verifica se o rei estaria em xeque na nova posição
            const wouldBeInCheck = isKingUnderAttack(toRow, toCol, piece);
            
            // Desfaz o movimento
            board[fromRow][fromCol] = piece;
            board[toRow][toCol] = originalPiece;
            
            // Retorna true apenas se o rei não ficaria em xeque
            return !wouldBeInCheck;
        }
    }

    // Verifica se o movimento é um roque: o rei se move 2 casas na mesma linha
    if (rowDiff === 0 && colDiff === 2) {
        return isLegalCastleMove(piece, fromRow, fromCol, toRow, toCol);
    }

    return false;
}

function isPathSafeForKing(positions, kingPiece) {
    for (let pos of positions) {
        if (isKingUnderAttack(pos.row, pos.col, kingPiece)) {
            console.log("Rei está sob ataque em:", pos.row, pos.col);
            return false;
        }
    }
    return true;
}

function isLegalCastleMove(piece, fromRow, fromCol, toRow, toCol) {
    // Se o rei já se moveu, o roque não é permitido
    if(piece === 'K' && whiteKingMoved) return false;
    if(piece === 'k' && blackKingMoved) return false;

    // Para roque curto
    if (toCol === fromCol + 2 && fromRow === toRow) {
        // Verifica a torre na posição esperada e se ela se moveu
        if(piece ==='K' && whiteRookMovedRight) return false;
        if(piece ==='k' && blackRookMovedRight) return false;
        if (board[fromRow][7] === 'R' || board[fromRow][7] === 'r') {
            if (isPathClear(fromRow, fromCol, toRow, toCol)) {
                // Verifica se as casas pelas quais o rei passa estão seguras:
                // Por exemplo, para roque curto, verifica [fromRow, fromCol], [fromRow, fromCol+1] e [fromRow, fromCol+2]
                if (isPathSafeForKing([
                        { row: fromRow, col: fromCol },
                        { row: fromRow, col: fromCol + 1 },
                        { row: fromRow, col: fromCol + 2 }
                    ], piece)) {
                    return true;
                }
            }
        }
    }
    // Para roque longo
    if (toCol === fromCol - 2 && fromRow === toRow) {
        if(piece === 'K' && whiteRookMovedLeft) return false;
        if(piece === 'k' && blackRookMovedLeft) return false;
        if (board[fromRow][0] === 'R' || board[fromRow][0] === 'r') {
            if (isPathClear(fromRow, fromCol, toRow, toCol)) {
                // Para roque longo, verifica [fromRow, fromCol], [fromRow, fromCol-1] e [fromRow, fromCol-2]
                if (isPathSafeForKing([
                        { row: fromRow, col: fromCol },
                        { row: fromRow, col: fromCol - 1 },
                        { row: fromRow, col: fromCol - 2 }
                    ], piece)) {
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



function isKingUnderAttack(kingRow, kingCol, kingPiece) {  
    // Se kingPiece não foi fornecido, pega do tabuleiro
    if (!kingPiece && board[kingRow] && board[kingRow][kingCol]) {
        kingPiece = board[kingRow][kingCol];
    }
    if (!kingPiece) {
        return false;
    }

    // Verifica ataques por peões
    // Peões brancos (P) atacam para cima (linha menor), peões pretos (p) atacam para baixo (linha maior)
    if (kingPiece === kingPiece.toUpperCase()) { // Rei branco
        // Verifica ataques de peões pretos (que vêm de cima)
        if (kingRow > 0) {
            if (kingCol > 0 && board[kingRow - 1][kingCol - 1] === 'p') return true;
            if (kingCol < 7 && board[kingRow - 1][kingCol + 1] === 'p') return true;
        }
    } else { // Rei preto
        // Verifica ataques de peões brancos (que vêm de baixo)
        if (kingRow < 7) {
            if (kingCol > 0 && board[kingRow + 1][kingCol - 1] === 'P') return true;
            if (kingCol < 7 && board[kingRow + 1][kingCol + 1] === 'P') return true;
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
            const attacker = board[newRow][newCol];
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
            const attacker = board[r][c];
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
            const attacker = board[r][c];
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
            const attacker = board[newRow][newCol];
            if (attacker && attacker.toLowerCase() === 'k' && isEnemy(kingPiece, attacker)) {
                return true;
            }
        }
    }

    return false;
}

function isAttackedByKing(kingRow, kingCol) {
    const kingMoves = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1],          [0, 1],
        [1, -1], [1, 0], [1, 1]
    ];
    for (let move of kingMoves) {
        const newRow = kingRow + move[0];
        const newCol = kingCol + move[1];
        
        if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
            const piece = board[newRow][newCol];
            if (piece && piece.toLowerCase() === 'k') {
                return true;
            }
        }
    }
    return false;
}

function canBlockAttack(color, kingRow, kingCol) {
    // Esta função verifica se alguma peça pode bloquear o ataque ao rei
    // Por simplicidade, vamos focar nos ataques diretos (não cavalos)
    
    const kingPiece = board[kingRow][kingCol];
    const attackingPieces = [];
    
    // Encontra todas as peças que estão atacando o rei
    // Verifica ataques horizontais e verticais
    const directionsRH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let direction of directionsRH) {
        let r = kingRow + direction[0];
        let c = kingCol + direction[1];
        const path = [];
        
        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
            const attacker = board[r][c];
            if (attacker !== undefined) {
                if (isEnemy(kingPiece, attacker) && 
                    (attacker.toLowerCase() === 'r' || attacker.toLowerCase() === 'q')) {
                    attackingPieces.push({ row: r, col: c, path: [...path] });
                }
                break;
            }
            path.push({ row: r, col: c });
            r += direction[0];
            c += direction[1];
        }
    }
    
    // Verifica ataques diagonais
    const directionsDiag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (let direction of directionsDiag) {
        let r = kingRow + direction[0];
        let c = kingCol + direction[1];
        const path = [];
        
        while (r >= 0 && r < 8 && c >= 0 && c < 8) {
            const attacker = board[r][c];
            if (attacker !== undefined) {
                if (isEnemy(kingPiece, attacker) && 
                    (attacker.toLowerCase() === 'b' || attacker.toLowerCase() === 'q')) {
                    attackingPieces.push({ row: r, col: c, path: [...path] });
                }
                break;
            }
            path.push({ row: r, col: c });
            r += direction[0];
            c += direction[1];
        }
    }
    
    // Se há mais de um atacante, não pode bloquear
    if (attackingPieces.length > 1) return false;
    if (attackingPieces.length === 0) return false;
    
    const attacker = attackingPieces[0];
    
    // Tenta bloquear ou capturar
    for (let fromRow = 0; fromRow < 8; fromRow++) {
        for (let fromCol = 0; fromCol < 8; fromCol++) {
            const piece = board[fromRow][fromCol];
            if (piece && isFriendly(piece, color) && piece.toLowerCase() !== 'k') {
                
                // Tenta capturar o atacante
                if (isLegalMove(piece, fromRow, fromCol, attacker.row, attacker.col, true)) {
                    // Simula o movimento
                    const originalPiece = board[attacker.row][attacker.col];
                    board[attacker.row][attacker.col] = piece;
                    board[fromRow][fromCol] = undefined;
                    
                    const stillInCheck = isKingUnderAttack(kingRow, kingCol, kingPiece);
                    
                    // Desfaz o movimento
                    board[fromRow][fromCol] = piece;
                    board[attacker.row][attacker.col] = originalPiece;
                    
                    if (!stillInCheck) return true;
                }
                
                // Tenta bloquear o caminho
                for (let pathPos of attacker.path) {
                    if (isLegalMove(piece, fromRow, fromCol, pathPos.row, pathPos.col, false)) {
                        // Simula o movimento
                        board[pathPos.row][pathPos.col] = piece;
                        board[fromRow][fromCol] = undefined;
                        
                        const stillInCheck = isKingUnderAttack(kingRow, kingCol, kingPiece);
                        
                        // Desfaz o movimento
                        board[fromRow][fromCol] = piece;
                        board[pathPos.row][pathPos.col] = undefined;
                        
                        if (!stillInCheck) return true;
                    }
                }
            }
        }
    }
    
    return false;
}

function isCheckmate(color) {
    console.log(`Verificando xeque-mate para: ${color}`);

    try {
        // 1. Encontra o rei da cor
        const kingPos = findKing(color);
        if (!kingPos) {
            console.error("Rei não encontrado para a cor:", color);
            return false;
        }

        const { row: kingRow, col: kingCol } = kingPos;
        const kingPiece = board[kingRow][kingCol];
        console.log(`Rei ${color} encontrado em [${kingRow}, ${kingCol}]`);

        // 2. Se o rei não está em xeque, não é mate
        if (!isKingUnderAttack(kingRow, kingCol, kingPiece)) {
            console.log(`Rei ${color} não está em xeque`);
            return false;
        }
        console.log(`Rei ${color} está em xeque, verificando se há movimentos válidos...`);
        
        // 3. Verifica se o rei pode se mover para uma casa segura
        const kingMoves = [
            [-1, -1], [-1, 0], [-1, 1],
            [0, -1],           [0, 1],
            [1, -1],  [1, 0],  [1, 1]
        ];

        for (let move of kingMoves) {
            const newRow = kingRow + move[0];
            const newCol = kingCol + move[1];
            
            // Verifica se a nova posição está dentro do tabuleiro
            if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
                const destinationPiece = board[newRow][newCol];
                
                // Verifica se pode mover para esta posição (vazia ou com peça inimiga)
                if (!destinationPiece || !isFriendly(destinationPiece, color)) {
                    // Simula o movimento do rei
                    const originalPiece = board[newRow][newCol];
                    board[newRow][newCol] = kingPiece;
                    board[kingRow][kingCol] = undefined;
                    
                    // Verifica se o rei ainda estaria em xeque
                    const stillInCheck = isKingUnderAttack(newRow, newCol, kingPiece);
                    
                    // Desfaz o movimento
                    board[kingRow][kingCol] = kingPiece;
                    board[newRow][newCol] = originalPiece;
                    
                    // Se o rei não estaria em xeque, não é mate
                    if (!stillInCheck) {
                        console.log(`Rei pode escapar para [${newRow}, ${newCol}]`);
                        return false;
                    }
                }
            }
        }

        // 4. Verifica se alguma peça pode bloquear o ataque ou capturar o atacante
        if (canBlockAttack(color, kingRow, kingCol)) {
            console.log("Ataque pode ser bloqueado ou atacante capturado");
            return false;
        }

        // 5. Nenhum movimento possível remove o xeque, então é xeque-mate
        console.log(`Xeque-mate confirmado para ${color}`);

        // Atualiza a mensagem de vitória
        const winner = color === 'white' ? 'black' : 'white';
        const winnerName = winner === 'white' ? 'Brancas' : 'Pretas';
        updateGameMessage(`${winnerName} vencem por Xeque-mate!`, 'win');
        
        return true;
        
    } catch (error) {
        console.error("Erro na verificação de xeque-mate:", error);
        return false;
    }
    
}

