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
         // console.log("Rei está sob ataque em:", pos.row, pos.col);
            return false;
        }
    }
    return true;
}

function isLegalCastleMove(piece, fromRow, fromCol, toRow, toCol, boardState) {
  // só rei movendo 2 colunas na mesma fileira
  if ((piece !== 'K' && piece !== 'k') || fromRow !== toRow || Math.abs(toCol - fromCol) !== 2) {
    return false;
  }

  const isWhite = (piece === 'K');
  const row = fromRow;
  const goingShort = (toCol > fromCol);       // g-col (curto) ou c-col (longo)
  const rookCol    = goingShort ? 7 : 0;      // torre direita/esquerda
  const rookChar   = isWhite ? 'R' : 'r';

  // 1) flags: rei e torre nunca se moveram (use as GLOBAIS)
  if (isWhite ? !!window.whiteKingMoved : !!window.blackKingMoved) return false;
  if (isWhite) {
    if (goingShort && !!window.whiteRookMovedRight) return false;
    if (!goingShort && !!window.whiteRookMovedLeft)  return false;
  } else {
    if (goingShort && !!window.blackRookMovedRight) return false;
    if (!goingShort && !!window.blackRookMovedLeft)  return false;
  }

  // 2) a torre correta precisa existir
  if (boardState[row][rookCol] !== rookChar) return false;

  // 3) TODAS as casas entre rei e torre devem estar vazias
  // curto: f,g  |  longo: d,c,b
  if (goingShort) {
    if (boardState[row][fromCol + 1] !== undefined) return false; // f
    if (boardState[row][fromCol + 2] !== undefined) return false; // g (destino do rei)
  } else {
    if (boardState[row][fromCol - 1] !== undefined) return false; // d
    if (boardState[row][fromCol - 2] !== undefined) return false; // c (destino do rei)
    if (boardState[row][fromCol - 3] !== undefined) return false; // b
  }

  // 4) rei não pode estar em xeque nem cruzar/cair em casas atacadas
  const pathCols = goingShort ? [fromCol, fromCol + 1, fromCol + 2]
                              : [fromCol, fromCol - 1, fromCol - 2];

  if (typeof isSquareAttacked === 'function') {
    const color = isWhite ? 'white' : 'black';
    for (const c of pathCols) {
      if (isSquareAttacked(color, row, c, boardState)) return false;
    }
  } else if (typeof isPathSafeForKing === 'function') {
    const path = pathCols.map(c => ({ row, col: c }));
    if (!isPathSafeForKing(path, piece, boardState)) return false;
  }

  return true;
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




// Mude a assinatura da função para aceitar 'isSimulation'
function isCheckmate(color, boardState, isSimulation = false) { 
    const kingPos = findKing(color, boardState); 
    if (!kingPos) {
        return false;
    }

    if (!isKingUnderAttack(kingPos.row, kingPos.col, boardState[kingPos.row][kingPos.col], boardState)) {
        return false;
    }

    const allLegalMoves = generateAllLegalMoves(color, boardState);

    if (allLegalMoves.length > 0) {
        return false;
    }

    // Se chegou aqui, é mate.
    // SÓ ENCERRA O JOGO SE NÃO FOR UMA SIMULAÇÃO
    if (!isSimulation) {
        const winner = color === 'white' ? 'black' : 'white';
        const winnerName = winner === 'white' ? 'Brancas' : 'Pretas';
        updateGameMessage(`${winnerName} vencem por Xeque-mate!`, 'win');
        gameOver = true;
    }

    return true;
}

