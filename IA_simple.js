/**
 * IA_simple.js
 *
 * Chess AI escrito do zero com base em ideias de motores open-source
 * minimalistas como o micro-Max (H.G. Muller, domínio público) e o
 * TSCP (Tom Kerrigan, domínio público). O foco é manter o código curto,
 * legível e suficientemente forte para partidas casuais.
 */
(function (root) {
    'use strict';

    const CHECKMATE_SCORE = 900000;
    const INF = 1e9;

    const pieceValues = {
        p: 100,
        n: 320,
        b: 330,
        r: 500,
        q: 900,
        k: 0
    };

    const PST_WHITE = {
        p: [
            [0, 0, 0, 0, 0, 0, 0, 0],
            [5, 5, 5, 5, 5, 5, 5, 5],
            [1, 1, 2, 3, 3, 2, 1, 1],
            [0, 0, 1, 4, 4, 1, 0, 0],
            [0, 0, 0, 3, 3, 0, 0, 0],
            [0, -1, -2, 0, 0, -2, -1, 0],
            [0, 0, 0, -4, -4, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0]
        ],
        n: [
            [-5, -4, -3, -3, -3, -3, -4, -5],
            [-4, -2, 0, 0, 0, 0, -2, -4],
            [-3, 0, 1, 2, 2, 1, 0, -3],
            [-3, 0, 2, 3, 3, 2, 0, -3],
            [-3, -1, 2, 3, 3, 2, -1, -3],
            [-3, 0, 1, 2, 2, 1, 0, -3],
            [-4, -2, 0, 0, 0, 0, -2, -4],
            [-5, -4, -3, -3, -3, -3, -4, -5]
        ],
        b: [
            [-2, -1, -1, -1, -1, -1, -1, -2],
            [-1, 0, 0, 0, 0, 0, 0, -1],
            [-1, 0, 1, 2, 2, 1, 0, -1],
            [-1, 1, 1, 2, 2, 1, 1, -1],
            [-1, 0, 2, 2, 2, 2, 0, -1],
            [-1, 2, 2, 2, 2, 2, 2, -1],
            [-1, 1, 0, 0, 0, 0, 1, -1],
            [-2, -1, -1, -1, -1, -1, -1, -2]
        ],
        r: [
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 0, 0, 0, 0, 0, 0],
            [0, 1, 1, 1, 1, 1, 1, 0],
            [0, 0, 0, 0, 0, 0, 0, 0]
        ],
        q: [
            [-4, -2, -2, -1, -1, -2, -2, -4],
            [-2, 0, 0, 0, 0, 0, 0, -2],
            [-2, 0, 1, 1, 1, 1, 0, -2],
            [-1, 0, 1, 1, 1, 1, 0, -1],
            [0, 0, 1, 1, 1, 1, 0, -1],
            [-2, 1, 1, 1, 1, 1, 0, -2],
            [-2, 0, 1, 0, 0, 0, 0, -2],
            [-4, -2, -2, -1, -1, -2, -2, -4]
        ],
        k: [
            [-3, -4, -4, -5, -5, -4, -4, -3],
            [-3, -4, -4, -5, -5, -4, -4, -3],
            [-3, -4, -4, -5, -5, -4, -4, -3],
            [-3, -4, -4, -5, -5, -4, -4, -3],
            [-2, -3, -3, -4, -4, -3, -3, -2],
            [-1, -2, -2, -2, -2, -2, -2, -1],
            [2, 3, 1, 0, 0, 1, 3, 2],
            [2, 4, 2, 0, 0, 2, 4, 2]
        ]
    };

    function flipTable(table) {
        const result = [];
        for (let r = 0; r < 8; r++) {
            result[r] = [];
            for (let c = 0; c < 8; c++) {
                result[r][c] = table[7 - r][c];
            }
        }
        return result;
    }

    const PST_BLACK = {
        p: flipTable(PST_WHITE.p),
        n: flipTable(PST_WHITE.n),
        b: flipTable(PST_WHITE.b),
        r: flipTable(PST_WHITE.r),
        q: flipTable(PST_WHITE.q),
        k: flipTable(PST_WHITE.k)
    };

    const KNIGHT_STEPS = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1]
    ];

    const KING_STEPS = [
        [-1, -1], [-1, 0], [-1, 1],
        [0, -1],           [0, 1],
        [1, -1],  [1, 0],  [1, 1]
    ];

    const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    const QUEEN_DIRS = ROOK_DIRS.concat(BISHOP_DIRS);

    const performanceNow = (typeof performance !== 'undefined' && typeof performance.now === 'function')
        ? () => performance.now()
        : () => Date.now();

    function ensureMoveHistory() {
        if (!Array.isArray(root.moveHistory)) {
            root.moveHistory = [];
        }
        return root.moveHistory;
    }

    const openingBook = new Map([
        ["e2e4", ["e7e5", "c7c5", "e7e6", "c7c6"]],
        ["d2d4", ["d7d5", "g8f6", "e7e6", "c7c5"]],
        ["c2c4", ["e7e5", "g8f6", "c7c5"]],
        ["g1f3", ["d7d5", "g8f6", "c7c5"]],
        ["e2e4,e7e5,g1f3", ["b8c6", "a7a6", "g8f6"]],
        ["e2e4,c7c5", ["g8f6", "e7e6", "d7d6"]],
        ["d2d4,d7d5,c2c4", ["e7e6", "c7c6", "d5c4"]],
        ["c2c4,e7e5,g2g3", ["g8f6", "b8c6"]],
    ]);

    function moveToUci(move) {
        let uci = String.fromCharCode(97 + move.from.col) + (8 - move.from.row) +
            String.fromCharCode(97 + move.to.col) + (8 - move.to.row);
        if (move.promotion) {
            uci += move.promotion.toLowerCase();
        }
        return uci;
    }

    function pickBookMove(state, legalMoves) {
        const history = Array.isArray(root.moveHistory) ? root.moveHistory.join(',') : '';
        const options = openingBook.get(history);
        if (!options) return null;
        const candidates = options.slice();
        for (let i = candidates.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
        }
        const moves = legalMoves || generateMoves(state, 'black');
        for (const uci of candidates) {
            const match = moves.find(m => moveToUci(m) === uci);
            if (match) return match;
        }
        return null;
    }

    function readFlag(name, fallback) {
        return typeof root[name] !== 'undefined' ? root[name] : fallback;
    }

    function cloneBoard(board) {
        const copy = new Array(8);
        for (let r = 0; r < 8; r++) {
            copy[r] = board[r].slice(0);
        }
        return copy;
    }

    function isColorPiece(piece, color) {
        if (!piece) return false;
        return color === 'white' ? piece === piece.toUpperCase() : piece === piece.toLowerCase();
    }

    function opponent(color) {
        return color === 'white' ? 'black' : 'white';
    }

    function buildState(sideToMove, boardOverride) {
        return {
            board: cloneBoard(boardOverride || root.board),
            sideToMove: sideToMove,
            castleRights: {
                whiteShort: !readFlag('whiteKingMoved', false) && !readFlag('whiteRookMovedRight', false),
                whiteLong: !readFlag('whiteKingMoved', false) && !readFlag('whiteRookMovedLeft', false),
                blackShort: !readFlag('blackKingMoved', false) && !readFlag('blackRookMovedRight', false),
                blackLong: !readFlag('blackKingMoved', false) && !readFlag('blackRookMovedLeft', false)
            },
            enPassant: root.enPassantTarget ? { row: root.enPassantTarget.row, col: root.enPassantTarget.col } : null
        };
    }

    function inBounds(row, col) {
        return row >= 0 && row < 8 && col >= 0 && col < 8;
    }

    function addMove(state, color, move, bucket) {
        const nextState = applyMove(state, move);
        if (isKingInCheck(nextState, color)) {
            return;
        }
        move.nextState = nextState;
        move.orderScore = scoreMove(move);
        bucket.push(move);
    }

    function generateMoves(state, color) {
        const moves = [];
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = state.board[row][col];
                if (!isColorPiece(piece, color)) continue;
                const lower = piece.toLowerCase();
                switch (lower) {
                    case 'p':
                        generatePawnMoves(state, color, row, col, piece, moves);
                        break;
                    case 'n':
                        generateLeaperMoves(state, color, row, col, piece, KNIGHT_STEPS, moves);
                        break;
                    case 'b':
                        generateSliderMoves(state, color, row, col, piece, BISHOP_DIRS, moves);
                        break;
                    case 'r':
                        generateSliderMoves(state, color, row, col, piece, ROOK_DIRS, moves);
                        break;
                    case 'q':
                        generateSliderMoves(state, color, row, col, piece, QUEEN_DIRS, moves);
                        break;
                    case 'k':
                        generateKingMoves(state, color, row, col, piece, moves);
                        break;
                }
            }
        }
        return moves;
    }

    function generatePawnMoves(state, color, row, col, piece, bucket) {
        const dir = color === 'white' ? -1 : 1;
        const startRow = color === 'white' ? 6 : 1;
        const promotionRow = color === 'white' ? 0 : 7;
        const promotions = color === 'white' ? ['Q', 'R', 'B', 'N'] : ['q', 'r', 'b', 'n'];
        const board = state.board;

        const oneStepRow = row + dir;
        if (inBounds(oneStepRow, col) && !board[oneStepRow][col]) {
            if (oneStepRow === promotionRow) {
                promotions.forEach(promo => {
                    addMove(state, color, {
                        color,
                        piece,
                        from: { row, col },
                        to: { row: oneStepRow, col },
                        captured: null,
                        promotion: promo
                    }, bucket);
                });
            } else {
                addMove(state, color, {
                    color,
                    piece,
                    from: { row, col },
                    to: { row: oneStepRow, col },
                    captured: null,
                    promotion: null
                }, bucket);

                const twoStepRow = row + dir * 2;
                if (row === startRow && !board[twoStepRow][col]) {
                    addMove(state, color, {
                        color,
                        piece,
                        from: { row, col },
                        to: { row: twoStepRow, col },
                        captured: null,
                        promotion: null,
                        setsEnPassant: { row: row + dir, col }
                    }, bucket);
                }
            }
        }

        for (const dc of [-1, 1]) {
            const targetCol = col + dc;
            const targetRow = row + dir;
            if (!inBounds(targetRow, targetCol)) continue;
            const targetPiece = board[targetRow][targetCol];
            if (targetPiece && isColorPiece(targetPiece, opponent(color))) {
                if (targetRow === promotionRow) {
                    promotions.forEach(promo => {
                        addMove(state, color, {
                            color,
                            piece,
                            from: { row, col },
                            to: { row: targetRow, col: targetCol },
                            captured: targetPiece,
                            promotion: promo
                        }, bucket);
                    });
                } else {
                    addMove(state, color, {
                        color,
                        piece,
                        from: { row, col },
                        to: { row: targetRow, col: targetCol },
                        captured: targetPiece,
                        promotion: null
                    }, bucket);
                }
            }
        }

        if (state.enPassant) {
            const target = state.enPassant;
            if (target.row === row + dir && Math.abs(target.col - col) === 1) {
                addMove(state, color, {
                    color,
                    piece,
                    from: { row, col },
                    to: { row: target.row, col: target.col },
                    captured: color === 'white' ? 'p' : 'P',
                    promotion: null,
                    isEnPassant: true
                }, bucket);
            }
        }
    }

    function generateLeaperMoves(state, color, row, col, piece, steps, bucket) {
        const board = state.board;
        for (const [dr, dc] of steps) {
            const nr = row + dr;
            const nc = col + dc;
            if (!inBounds(nr, nc)) continue;
            const target = board[nr][nc];
            if (target && isColorPiece(target, color)) continue;
            addMove(state, color, {
                color,
                piece,
                from: { row, col },
                to: { row: nr, col: nc },
                captured: target || null,
                promotion: null
            }, bucket);
        }
    }

    function generateSliderMoves(state, color, row, col, piece, dirs, bucket) {
        const board = state.board;
        for (const [dr, dc] of dirs) {
            let nr = row + dr;
            let nc = col + dc;
            while (inBounds(nr, nc)) {
                const target = board[nr][nc];
                if (target) {
                    if (!isColorPiece(target, color)) {
                        addMove(state, color, {
                            color,
                            piece,
                            from: { row, col },
                            to: { row: nr, col: nc },
                            captured: target,
                            promotion: null
                        }, bucket);
                    }
                    break;
                }
                addMove(state, color, {
                    color,
                    piece,
                    from: { row, col },
                    to: { row: nr, col: nc },
                    captured: null,
                    promotion: null
                }, bucket);
                nr += dr;
                nc += dc;
            }
        }
    }

    function generateKingMoves(state, color, row, col, piece, bucket) {
        generateLeaperMoves(state, color, row, col, piece, KING_STEPS, bucket);
        const board = state.board;
        const enemy = opponent(color);

        const rights = state.castleRights;
        if (color === 'black') {
            if (rights.blackShort && !board[0][5] && !board[0][6]) {
                if (!isSquareAttacked(state, 0, 4, enemy) && !isSquareAttacked(state, 0, 5, enemy) && !isSquareAttacked(state, 0, 6, enemy)) {
                    addMove(state, color, {
                        color,
                        piece,
                        from: { row, col },
                        to: { row: 0, col: 6 },
                        captured: null,
                        promotion: null,
                        isCastleShort: true
                    }, bucket);
                }
            }
            if (rights.blackLong && !board[0][1] && !board[0][2] && !board[0][3]) {
                if (!isSquareAttacked(state, 0, 4, enemy) && !isSquareAttacked(state, 0, 3, enemy) && !isSquareAttacked(state, 0, 2, enemy)) {
                    addMove(state, color, {
                        color,
                        piece,
                        from: { row, col },
                        to: { row: 0, col: 2 },
                        captured: null,
                        promotion: null,
                        isCastleLong: true
                    }, bucket);
                }
            }
        } else {
            if (rights.whiteShort && !board[7][5] && !board[7][6]) {
                if (!isSquareAttacked(state, 7, 4, enemy) && !isSquareAttacked(state, 7, 5, enemy) && !isSquareAttacked(state, 7, 6, enemy)) {
                    addMove(state, color, {
                        color,
                        piece,
                        from: { row, col },
                        to: { row: 7, col: 6 },
                        captured: null,
                        promotion: null,
                        isCastleShort: true
                    }, bucket);
                }
            }
            if (rights.whiteLong && !board[7][1] && !board[7][2] && !board[7][3]) {
                if (!isSquareAttacked(state, 7, 4, enemy) && !isSquareAttacked(state, 7, 3, enemy) && !isSquareAttacked(state, 7, 2, enemy)) {
                    addMove(state, color, {
                        color,
                        piece,
                        from: { row, col },
                        to: { row: 7, col: 2 },
                        captured: null,
                        promotion: null,
                        isCastleLong: true
                    }, bucket);
                }
            }
        }
    }

    function isSquareAttacked(state, row, col, attacker) {
        const board = state.board;
        const dir = attacker === 'white' ? -1 : 1;
        for (const dc of [-1, 1]) {
            const c = col + dc;
            // Peoes atacam em direcao oposta ao seu deslocamento (linha anterior para a cor atacante)
            const r = row - dir;
            if (!inBounds(r, c)) continue;
            const piece = board[r][c];
            if (piece === (attacker === 'white' ? 'P' : 'p')) {
                return true;
            }
        }

        for (const [dr, dc] of KNIGHT_STEPS) {
            const r = row + dr;
            const c = col + dc;
            if (!inBounds(r, c)) continue;
            const piece = board[r][c];
            if (piece === (attacker === 'white' ? 'N' : 'n')) return true;
        }

        const bishopPieces = attacker === 'white' ? ['B', 'Q'] : ['b', 'q'];
        for (const [dr, dc] of BISHOP_DIRS) {
            let r = row + dr;
            let c = col + dc;
            while (inBounds(r, c)) {
                const piece = board[r][c];
                if (piece) {
                    if (bishopPieces.indexOf(piece) !== -1) return true;
                    break;
                }
                r += dr;
                c += dc;
            }
        }

        const rookPieces = attacker === 'white' ? ['R', 'Q'] : ['r', 'q'];
        for (const [dr, dc] of ROOK_DIRS) {
            let r = row + dr;
            let c = col + dc;
            while (inBounds(r, c)) {
                const piece = board[r][c];
                if (piece) {
                    if (rookPieces.indexOf(piece) !== -1) return true;
                    break;
                }
                r += dr;
                c += dc;
            }
        }

        for (const [dr, dc] of KING_STEPS) {
            const r = row + dr;
            const c = col + dc;
            if (!inBounds(r, c)) continue;
            const piece = board[r][c];
            if (piece === (attacker === 'white' ? 'K' : 'k')) return true;
        }
        return false;
    }

    function findKingPosition(board, color) {
        const target = color === 'white' ? 'K' : 'k';
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                if (board[r][c] === target) return { row: r, col: c };
            }
        }
        return null;
    }

    function isKingInCheck(state, color) {
        const kingPos = findKingPosition(state.board, color);
        if (!kingPos) return false;
        return isSquareAttacked(state, kingPos.row, kingPos.col, opponent(color));
    }

    function applyMove(state, move) {
        const next = {
            board: cloneBoard(state.board),
            sideToMove: opponent(move.color),
            castleRights: Object.assign({}, state.castleRights),
            enPassant: null
        };

        const from = move.from;
        const to = move.to;
        const piece = move.piece;
        const board = next.board;

        board[from.row][from.col] = undefined;

        if (move.isEnPassant) {
            const captureRow = move.color === 'white' ? to.row + 1 : to.row - 1;
            board[captureRow][to.col] = undefined;
        }

        let placedPiece = move.promotion ? move.promotion : piece;
        board[to.row][to.col] = placedPiece;

        if (piece === 'k') {
            next.castleRights.blackShort = false;
            next.castleRights.blackLong = false;
        }
        if (piece === 'K') {
            next.castleRights.whiteShort = false;
            next.castleRights.whiteLong = false;
        }

        if (piece === 'r') {
            if (from.row === 0 && from.col === 0) next.castleRights.blackLong = false;
            if (from.row === 0 && from.col === 7) next.castleRights.blackShort = false;
        }
        if (piece === 'R') {
            if (from.row === 7 && from.col === 0) next.castleRights.whiteLong = false;
            if (from.row === 7 && from.col === 7) next.castleRights.whiteShort = false;
        }

        if (move.captured === 'R') {
            if (to.row === 7 && to.col === 0) next.castleRights.whiteLong = false;
            if (to.row === 7 && to.col === 7) next.castleRights.whiteShort = false;
        }
        if (move.captured === 'r') {
            if (to.row === 0 && to.col === 0) next.castleRights.blackLong = false;
            if (to.row === 0 && to.col === 7) next.castleRights.blackShort = false;
        }

        if (move.isCastleShort) {
            const row = move.color === 'white' ? 7 : 0;
            board[row][5] = board[row][7];
            board[row][7] = undefined;
        }
        if (move.isCastleLong) {
            const row = move.color === 'white' ? 7 : 0;
            board[row][3] = board[row][0];
            board[row][0] = undefined;
        }

        if (piece.toLowerCase() === 'p' && Math.abs(to.row - from.row) === 2) {
            next.enPassant = { row: (to.row + from.row) / 2, col: from.col };
        } else if (move.setsEnPassant) {
            next.enPassant = { row: move.setsEnPassant.row, col: move.setsEnPassant.col };
        } else {
            next.enPassant = null;
        }

        return next;
    }

    function evalPieceSquare(piece, row, col) {
        const lower = piece.toLowerCase();
        if (lower === 'k') return 0;
        if (piece === piece.toLowerCase()) {
            return PST_BLACK[lower][row][col];
        }
        return -PST_WHITE[lower][row][col];
    }

    function evaluate(state) {
        let score = 0;
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = state.board[row][col];
                if (!piece) continue;
                const lower = piece.toLowerCase();
                const base = pieceValues[lower];
                if (piece === piece.toLowerCase()) {
                    score += base + evalPieceSquare(piece, row, col);
                } else {
                    score -= base + evalPieceSquare(piece, row, col);
                }
            }
        }

        const whiteInfo = generateAttackInfo(state, 'white');
        const blackInfo = generateAttackInfo(state, 'black');
        score += (blackInfo.mobility - whiteInfo.mobility) * 3;

        if (whiteInfo.inCheck) score += 60;
        if (blackInfo.inCheck) score -= 60;

        if (!state.castleRights.blackShort && !state.castleRights.blackLong) {
            const kingPos = findKingPosition(state.board, 'black');
            if (kingPos && kingPos.row > 1) score -= 40 * (kingPos.row - 1);
        }

        return score;
    }

    function generateAttackInfo(state, color) {
        const enemy = opponent(color);
        const map = new Map();
        let mobility = 0;
        const kingPos = findKingPosition(state.board, enemy);
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = state.board[row][col];
                if (!isColorPiece(piece, color)) continue;
                const lower = piece.toLowerCase();
                mobility += attackContributions(state.board, lower, piece, row, col, map);
            }
        }
        const inCheck = kingPos ? isSquareAttacked(state, kingPos.row, kingPos.col, color) : false;
        return { map, mobility, inCheck };
    }

    function attackContributions(board, lower, piece, row, col, map) {
        let count = 0;
        if (lower === 'p') {
            const dir = piece === piece.toLowerCase() ? 1 : -1;
            for (const dc of [-1, 1]) {
                const r = row + dir;
                const c = col + dc;
                if (!inBounds(r, c)) continue;
                const key = r + ',' + c;
                map.set(key, (map.get(key) || 0) + 1);
                count++;
            }
            return count;
        }
        if (lower === 'n') {
            for (const [dr, dc] of KNIGHT_STEPS) {
                const r = row + dr;
                const c = col + dc;
                if (!inBounds(r, c)) continue;
                const key = r + ',' + c;
                map.set(key, (map.get(key) || 0) + 1);
                count++;
            }
            return count;
        }
        if (lower === 'k') {
            for (const [dr, dc] of KING_STEPS) {
                const r = row + dr;
                const c = col + dc;
                if (!inBounds(r, c)) continue;
                const key = r + ',' + c;
                map.set(key, (map.get(key) || 0) + 1);
                count++;
            }
            return count;
        }
        const dirs = lower === 'b' ? BISHOP_DIRS : lower === 'r' ? ROOK_DIRS : QUEEN_DIRS;
        for (const [dr, dc] of dirs) {
            let r = row + dr;
            let c = col + dc;
            while (inBounds(r, c)) {
                const key = r + ',' + c;
                map.set(key, (map.get(key) || 0) + 1);
                count++;
                if (board[r][c]) break;
                r += dr;
                c += dc;
            }
        }
        return count;
    }

    function scoreMove(move) {
        let score = 0;
        if (move.captured) {
            score += pieceValues[move.captured.toLowerCase()] * 10;
        }
        if (move.promotion) {
            score += pieceValues[move.promotion.toLowerCase()] * 5;
        }
        if (move.isCastleShort || move.isCastleLong) {
            score += 30;
        }
        return score;
    }

    function alphaBeta(state, depth, alpha, beta, maximizing, deadline, ply, stats) {
        if (performanceNow() >= deadline) {
            return { aborted: true };
        }
        if (depth === 0) {
            stats.nodes++;
            return { score: evaluate(state), aborted: false };
        }

        const color = maximizing ? 'black' : 'white';
        const moves = generateMoves(state, color);
        if (moves.length === 0) {
            if (isKingInCheck(state, color)) {
                const mateScore = CHECKMATE_SCORE - ply;
                return { score: maximizing ? -mateScore : mateScore, aborted: false };
            }
            return { score: 0, aborted: false };
        }

        moves.sort((a, b) => (b.orderScore || 0) - (a.orderScore || 0));

        let bestMove = null;
        if (maximizing) {
            let value = -INF;
            for (const move of moves) {
                const child = move.nextState || applyMove(state, move);
                const result = alphaBeta(child, depth - 1, alpha, beta, false, deadline, ply + 1, stats);
                if (result.aborted) return result;
                if (result.score > value) {
                    value = result.score;
                    bestMove = move;
                }
                alpha = Math.max(alpha, value);
                if (alpha >= beta) break;
            }
            return { score: value, move: bestMove, aborted: false };
        } else {
            let value = INF;
            for (const move of moves) {
                const child = move.nextState || applyMove(state, move);
                const result = alphaBeta(child, depth - 1, alpha, beta, true, deadline, ply + 1, stats);
                if (result.aborted) return result;
                if (result.score < value) {
                    value = result.score;
                    bestMove = move;
                }
                beta = Math.min(beta, value);
                if (alpha >= beta) break;
            }
            return { score: value, move: bestMove, aborted: false };
        }
    }

    function iterativeDeepening(state, maxDepth, timeLimitMs) {
        const deadline = performanceNow() + timeLimitMs;
        const stats = { nodes: 0 };
        let best = null;
        for (let depth = 1; depth <= maxDepth; depth++) {
            const result = alphaBeta(state, depth, -INF, INF, state.sideToMove === 'black', deadline, 0, stats);
            if (result.aborted) break;
            best = result.move || best;
        }
        return best;
    }

    async function makeComputerMove() {
        if (!root.board || root.currentTurn !== 'black' || root.gameOver) {
            return;
        }

        const sharedHistory = ensureMoveHistory();
        if (sharedHistory !== root.moveHistory) {
            root.moveHistory = sharedHistory;
        }

        const currentState = buildState('black');
        const legalMovesNow = generateMoves(currentState, 'black');

        if (legalMovesNow.length === 0) {
            if (isKingInCheck({ board: root.board, enPassant: root.enPassantTarget, castleRights: {}, sideToMove: 'black' }, 'black')) {
                root.updateGameMessage ? root.updateGameMessage('Xeque-mate! Você venceu.') : null;
            } else {
                root.updateGameMessage ? root.updateGameMessage('Empate por afogamento.') : null;
            }
            root.gameOver = true;
            return;
        }

        const level = typeof root.aiDifficulty === 'number' ? root.aiDifficulty : 3;
        let chosenMove = pickBookMove(currentState, legalMovesNow);

        if (!chosenMove) {
            if (level <= 1) {
                chosenMove = legalMovesNow[Math.floor(Math.random() * legalMovesNow.length)];
            } else {
                const config = {
                    2: { depth: 2, time: 200 },
                    3: { depth: 3, time: 700 },
                    4: { depth: 4, time: 1400 }
                };
                const chosenConfig = config[level] || { depth: Math.min(5, 2 + level), time: 1000 + (level - 3) * 400 };
                const searchState = buildState('black');
                const best = iterativeDeepening(searchState, chosenConfig.depth, chosenConfig.time);
                chosenMove = best || null;
            }
        }

        if (!chosenMove) {
            chosenMove = legalMovesNow[Math.floor(Math.random() * legalMovesNow.length)];
        }

        await commitMove(chosenMove);
    }

    async function commitMove(move) {
        const board = root.board;
        const from = move.from;
        const to = move.to;
        const movingPiece = board[from.row][from.col];
        const isPromotion = !!move.promotion;

        const applyFn = typeof root.applyMove === 'function'
            ? root.applyMove
            : (typeof root.animateAndApplyMove === 'function' ? root.animateAndApplyMove : null);
        let usedAnimation = false;

        if (applyFn && typeof movingPiece !== 'undefined') {
            const moveObj = {
                from: { row: from.row, col: from.col },
                to: { row: to.row, col: to.col },
                piece: movingPiece
            };
            if (isPromotion && move.promotion) {
                moveObj.promotion = move.promotion;
            }
            try {
                await applyFn(moveObj, { actor: 'ai', duration: 260, easing: 'ease-in-out' });
                usedAnimation = true;
            } catch (err) {
                console.error('applyMove falhou; usando commit manual.', err);
            }
        }

        if (usedAnimation) {
            const moveString =
                String.fromCharCode(97 + from.col) + (8 - from.row) +
                String.fromCharCode(97 + to.col) + (8 - to.row) +
                (isPromotion && move.promotion ? String(move.promotion).toLowerCase() : '');
            const historyRef = Array.isArray(root.window && root.window.moveHistory)
                ? root.window.moveHistory
                : root.moveHistory;
            if (Array.isArray(historyRef)) {
                console.log(`Pretas jogaram: ${moveString}`);
                console.log(`Historico completo: ${historyRef.join(', ')}`);
                root.moveHistory = historyRef;
            }
            if (typeof root.window !== 'undefined') {
                root.currentTurn = root.window.currentTurn;
                root.currentBoard = root.window.board;
                root.board = root.window.board;
                if (typeof root.window.gameOver === 'boolean') {
                    root.gameOver = root.window.gameOver;
                }
            }
            return;
        }

        const placedPiece = isPromotion ? move.promotion : movingPiece;

        board[from.row][from.col] = undefined;

        if (move.isEnPassant) {
            const captureRow = move.color === 'white' ? to.row + 1 : to.row - 1;
            board[captureRow][to.col] = undefined;
        }

        board[to.row][to.col] = placedPiece;

        if (movingPiece === 'k') {
            root.blackKingMoved = true;
        }
        if (movingPiece === 'r') {
            if (from.row === 0 && from.col === 0) root.blackRookMovedLeft = true;
            if (from.row === 0 && from.col === 7) root.blackRookMovedRight = true;
        }

        if (move.captured === 'R') {
            if (to.row === 7 && to.col === 0) root.whiteRookMovedLeft = true;
            if (to.row === 7 && to.col === 7) root.whiteRookMovedRight = true;
        }

        if (move.isCastleShort) {
            board[0][5] = board[0][7];
            board[0][7] = undefined;
            root.blackHasCastled = true;
            root.blackRookMovedRight = true;
            root.blackKingMoved = true;
        }
        if (move.isCastleLong) {
            board[0][3] = board[0][0];
            board[0][0] = undefined;
            root.blackHasCastled = true;
            root.blackRookMovedLeft = true;
            root.blackKingMoved = true;
        }

        if (typeof root.updateEnPassantTarget === 'function') {
            root.updateEnPassantTarget(movingPiece, from.row, to.row, to.col);
        }

        let moveString = String.fromCharCode(97 + from.col) + (8 - from.row) + String.fromCharCode(97 + to.col) + (8 - to.row);
        if (isPromotion) {
            moveString += move.promotion.toLowerCase();
        }
        if (!Array.isArray(root.moveHistory)) {
            root.moveHistory = [];
        }
        root.moveHistory.push(moveString);
        console.log(`Pretas jogaram: ${moveString}`);
        console.log(`Historico completo: ${root.moveHistory.join(', ')}`);

        if (typeof root.renderBoard === 'function') {
            root.renderBoard();
        }

        root.currentTurn = 'white';
        if (typeof root.window !== 'undefined') {
            root.window.currentTurn = 'white';
            root.window.currentBoard = root.board;
            root.window.moveHistory = root.moveHistory;
        }
        root.currentBoard = root.board;

        if (typeof root.isCheckmate === 'function' && root.isCheckmate('white', board)) {
            root.updateGameMessage ? root.updateGameMessage('Xeque-mate! As pretas venceram.') : null;
            root.gameOver = true;
            return;
        }

        if (typeof root.announceCheck === 'function') {
            root.announceCheck('white');
        }
        if (typeof root.updateGameMessage === 'function') {
            root.updateGameMessage('Sua vez (Brancas)');
        }
    }

    function suggestMovesForColor(color, options = {}) {
        const normalizedColor = color === 'white' ? 'white' : 'black';
        const limit = Math.max(1, Math.min(8, options.count || 3));
        const boardOverride = Array.isArray(options.board) ? options.board : undefined;
        const state = buildState(normalizedColor, boardOverride);
        const moves = generateMoves(state, normalizedColor);
        if (!moves.length) return [];

        const scored = [];
        for (const move of moves) {
            const child = applyMove(state, move);
            const evalScore = evaluate(child);
            const normalizedScore = normalizedColor === 'white' ? -evalScore : evalScore;
            scored.push({
                move,
                score: normalizedScore,
                evalScore,
                uci: moveToUci(move)
            });
        }

        scored.sort((a, b) => b.score - a.score);
        return scored.slice(0, limit).map(entry => ({
            piece: entry.move.piece,
            from: { row: entry.move.from.row, col: entry.move.from.col },
            to: { row: entry.move.to.row, col: entry.move.to.col },
            promotion: entry.move.promotion || null,
            score: entry.score,
            rawScore: entry.evalScore,
            uci: entry.uci
        }));
    }

    if (typeof root.generateAllLegalMoves === 'undefined') {
        root.generateAllLegalMoves = function(color, boardState) {
            const state = buildState(color, boardState || root.board);
            const moves = generateMoves(state, color);
            return moves.map(move => ({
                piece: move.piece,
                from: { row: move.from.row, col: move.from.col },
                to: { row: move.to.row, col: move.to.col },
                promotion: move.promotion || null,
                captured: move.captured || null,
                isEnPassant: !!move.isEnPassant,
                isCastleShort: !!move.isCastleShort,
                isCastleLong: !!move.isCastleLong
            }));
        };
    }

    root.makeComputerMove = makeComputerMove;
    root.SimpleChessAI = {
        evaluate: evaluate,
        generateMoves: state => generateMoves(state, state.sideToMove),
        suggestMoves: suggestMovesForColor
    };

})(typeof window !== 'undefined' ? window : globalThis);
