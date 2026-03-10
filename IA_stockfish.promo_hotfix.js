/*
 * IA_stockfish.js
 *
 * Esta versão da IA utiliza o motor Stockfish compilado para JavaScript
 * através da biblioteca stockfish.js (Emscripten/WebAssembly).  O motor
 * roda em um Web Worker para não bloquear a interface principal.  Para
 * obter o melhor movimento, o script envia a posição atual em notação
 * UCI (usando `position startpos moves ...`) e um comando `go depth N`.
 * Quando a engine retorna `bestmove <lance>`, o lance é convertido
 * para o formato interno e aplicado usando a função `applyMove()` já
 * existente no projeto.
 *
 * Para utilizar esta IA, inclua este arquivo após main.js no
 * index.html e defina `aiDifficulty` (1 a 4).  A dificuldade controla
 * a profundidade de busca enviada ao Stockfish (quanto maior, mais
 * profunda a busca, porém mais lenta).
 */

(function() {
    // Referência para o Web Worker do Stockfish.  Inicializamos
    // sob demanda na primeira vez que `getBestMoveFromStockfish()` é
    // chamado.  Usamos importScripts dentro do worker para carregar
    // o motor a partir de uma CDN.  O URL precisa ser acessível via
    // CORS; recomendamos usar a versão hospedada no cdnjs.
    let stockfishWorker = null;

    /**
     * Inicializa o Web Worker para o motor Stockfish, se ainda não
     * estiver inicializado.  O worker contém código que importa o
     * motor via importScripts e encaminha mensagens entre a thread
     * principal e o motor.
     */
    function initStockfish() {
        // Inicializa o Web Worker sempre usando o arquivo local stockfish.js.
        // Isso evita erros de CORS ao tentar carregar scripts remotos em contextos
        // http://localhost ou file://.  Certifique‑se de que stockfish.js e
        // stockfish.wasm estejam no mesmo diretório do projeto.
        if (stockfishWorker) return;
        try {
            stockfishWorker = new Worker('stockfish.js');
        } catch (e) {
            console.error('Erro ao inicializar o Web Worker do Stockfish:', e);
            stockfishWorker = null;
        }
    }

    /**
     * Converte o tabuleiro atual e o histórico de lances em um comando
     * UCI para a engine.  Utiliza "position startpos moves ..." para
     * reconstruir a posição a partir da posição inicial.  O histórico
     * de lances deve estar no formato UCI (ex.: "e2e4", "e7e5").
     *
     * @returns {string} um comando UCI para definir a posição.
     */
    function buildPositionCommand() {
        const moves = Array.isArray(window.moveHistory) ? window.moveHistory : [];
        if (!moves || moves.length === 0) {
            return 'position startpos';
        }
        return 'position startpos moves ' + moves.join(' ');
    }

    /**
     * Determina a profundidade de busca para a engine Stockfish com base
     * na dificuldade desejada.  Profundidades mais altas proporcionam
     * jogadas mais fortes, mas aumentam o tempo de cálculo.
     *
     * @returns {number} profundidade de busca.
     */
    function getSearchDepth() {
        // Determine a profundidade de busca com base no rating da IA.  Usamos
        // window.aiRating (ou um valor padrão se não definido).  A função
        // getSearchDepthFromRating mapeia ratings para profundidades.
        const rating = typeof window.aiRating === 'number' ? window.aiRating : 2000;
        return getSearchDepthFromRating(rating);
    }

    /**
     * Converte um rating aproximado em uma profundidade de busca para o
     * motor Stockfish.  Ratings mais altos correspondem a buscas mais
     * profundas, tornando a IA mais forte porém mais lenta.  Ajuste
     * estes valores conforme necessário para equilibrar força e
     * desempenho.
     *
     * @param {number} rating
     * @returns {number} profundidade de busca
     */
    function getSearchDepthFromRating(rating) {
        if (rating <= 1000) return 3;  // iniciante
        if (rating <= 1600) return 6;  // intermediário
        if (rating <= 2000) return 8;  // avançado
        return 12; // Stockfish (máximo)
    }

    function currentEngineColor() {
        if (typeof window !== 'undefined' && typeof window.aiColor === 'string') {
            return window.aiColor;
        }
        return 'black';
    }

    /**
     * Envia a posição atual e comando `go depth N` para o engine e
     * aguarda pela resposta `bestmove`.  Retorna uma Promise que
     * resolve com o lance em notação UCI.
     *
     * @returns {Promise<string>} promessa que resolve com o bestmove.
     */
    function getBestMoveFromStockfish() {
        return new Promise((resolve) => {
            initStockfish();
            const positionCmd = buildPositionCommand();
            const depth = getSearchDepth();
            let bestMove = null;
            // Define manipulador de mensagens
            stockfishWorker.onmessage = function(event) {
                const line = event.data;
                if (typeof line !== 'string') return;
                // A engine emite várias linhas; procuramos por "bestmove"
                if (line.startsWith('bestmove')) {
                    const parts = line.split(' ');
                    bestMove = parts[1];
                    resolve(bestMove);
                }
            };
            // Envia comandos UCI para inicialização e cálculo
            stockfishWorker.postMessage('uci');
            stockfishWorker.postMessage('ucinewgame');
            stockfishWorker.postMessage(positionCmd);
            stockfishWorker.postMessage('go depth ' + depth);
            // Em caso de falha ou timeout, resolvemos com movimento nulo após 5 segundos
            setTimeout(() => {
                if (!bestMove) {
                    resolve('0000');
                }
            }, 5000);
        });
    }

    /**
     * Verifica a posição atual e retorna um lance de abertura aleatório
     * para as pretas, caso seja a primeira jogada das pretas e um conjunto
     * de respostas esteja disponível.  Isso introduz variedade nas aberturas
     * em vez de jogar sempre a mesma linha (por exemplo, francesa).
     *
     * @returns {string|null} um lance em notação UCI ou null se não houver lance de abertura.
     */
    function chooseRandomOpeningMove() {
        const hist = Array.isArray(window.moveHistory) ? window.moveHistory : [];
        const engineColor = currentEngineColor();

        if (engineColor === 'white') {
            if (hist.length !== 0) return null;
            const whiteOpenings = ['e2e4', 'd2d4', 'c2c4', 'g1f3'];
            const idx = Math.floor(Math.random() * whiteOpenings.length);
            return whiteOpenings[idx];
        }

        if (engineColor === 'black') {
            if (hist.length !== 1) return null;
            const whiteMove = hist[0];
            const openingResponses = {
                'e2e4': ['e7e5', 'c7c5', 'e7e6', 'c7c6'],
                'd2d4': ['d7d5', 'g8f6', 'g7g6', 'e7e6'],
                'c2c4': ['e7e5', 'g8f6', 'c7c5', 'e7e6'],
                'g2g3': ['d7d5', 'g8f6', 'e7e5'],
                'f2f4': ['e7e5', 'd7d5'],
            };
            const options = openingResponses[whiteMove];
            if (!options) return null;
            const idx = Math.floor(Math.random() * options.length);
            return options[idx];
        }

        return null;
    }

    /**
     * Converte um lance em notação UCI (ex.: "e2e4" ou "e7e8q") em
     * um objeto de movimento compatível com a função applyMove.
     *
     * @param {string} uci - string UCI
     * @returns {{from:{row:number,col:number}, to:{row:number,col:number}, promotion?:string}}
     */
    function convertUciToMove(uci) {
  const fromCol = uci.charCodeAt(0) - 97;
  const fromRow = 8 - parseInt(uci[1], 10);
  const toCol   = uci.charCodeAt(2) - 97;
  const toRow   = 8 - parseInt(uci[3], 10);
  const promotion = uci.length >= 5 ? uci[4].toLowerCase() : null;
  const piece = window.board[fromRow][fromCol];
  return { from: {row: fromRow, col: fromCol}, to: {row: toRow, col: toCol}, piece, promotion };
} 
    

    /**
     * Obtém uma lista dos melhores lances a partir do motor Stockfish
     * utilizando MultiPV.  Cria um novo Web Worker independente para
     * evitar interferir com a busca principal.  Os lances são
     * retornados em notação UCI (por exemplo, "e2e4").  Se o motor não
     * retornar resultados suficientes, a lista poderá conter menos
     * lances do que o solicitado.
     *
     * @param {number} numHints Número máximo de lances a retornar
     * @returns {Promise<string[]>} Uma promessa que resolve com um array de lances
     */
    function getHintMovesFromStockfish(numHints = 3) {
        return new Promise((resolve) => {
            // Inicializa um worker temporário para a consulta de dicas
            let hintWorker;
            try {
                hintWorker = new Worker('stockfish.js');
            } catch (e) {
                console.error('Erro ao inicializar worker de dicas:', e);
                resolve([]);
                return;
            }
            // Acumula lances por índice multipv
            const movesMap = new Map();
            // Comando para a posição atual
            const positionCmd = buildPositionCommand();
            const depth = getSearchDepth();
            // Define manipulador
            hintWorker.onmessage = function(event) {
                const line = event.data;
                if (typeof line !== 'string') return;
                if (line.startsWith('info')) {
                    // Procura por linhas com campo multipv e pv
                    // Exemplo: "info depth 12 multipv 2 score cp 23 ... pv e2e4 e7e5 g1f3"
                    const tokens = line.split(' ');
                    const mpvIdx = tokens.indexOf('multipv');
                    const pvIdx = tokens.indexOf('pv');
                    if (mpvIdx !== -1 && pvIdx !== -1 && mpvIdx + 1 < tokens.length && pvIdx + 1 < tokens.length) {
                        const mpv = parseInt(tokens[mpvIdx + 1]);
                        const move = tokens[pvIdx + 1];
                        if (mpv && move && !movesMap.has(mpv)) {
                            movesMap.set(mpv, move);
                        }
                    }
                } else if (line.startsWith('bestmove')) {
                    const result = [];
                    // Ordena as chaves para montar em ordem de PV
                    const keys = Array.from(movesMap.keys()).sort((a, b) => a - b);
                    for (const k of keys) {
                        if (result.length >= numHints) break;
                        const mv = movesMap.get(k);
                        if (mv) result.push(mv);
                    }
                    // Garante que o melhor lance esteja na lista
                    const parts = line.split(' ');
                    const best = parts[1];
                    if (best && result.indexOf(best) === -1) {
                        result.unshift(best);
                    }
                    while (result.length > numHints) result.pop();
                    // Encerra o worker e retorna
                    hintWorker.terminate();
                    resolve(result);
                }
            };
            // Envia comandos UCI para inicialização
            hintWorker.postMessage('uci');
            hintWorker.postMessage('ucinewgame');
            // Define o número de variações principais a considerar
            hintWorker.postMessage('setoption name MultiPV value ' + numHints);
            hintWorker.postMessage(positionCmd);
            hintWorker.postMessage('go depth ' + depth);
            // Timeout de segurança
            setTimeout(() => {
                hintWorker.terminate();
                // Se não encontrou nada, retorna vazio
                if (movesMap.size === 0) {
                    resolve([]);
                } else {
                    const keys = Array.from(movesMap.keys()).sort((a, b) => a - b);
                    const res = [];
                    for (const k of keys) {
                        if (res.length >= numHints) break;
                        const mv = movesMap.get(k);
                        if (mv) res.push(mv);
                    }
                    resolve(res);
                }
            }, 8000);
        });
    }

    /**
     * Substitui a lógica de movimento da IA pelo Stockfish.  Esta
     * função é chamada pelo jogo quando for a vez das pretas jogarem.
     * Ela obtém o melhor lance do motor e o aplica ao tabuleiro usando
     * applyMove().  Em caso de erro ou se o motor não retornar um
     * lance válido, não faz nada.
     */
    /**
     * Seleciona um lance de acordo com o rating da IA, introduzindo
     * erros propositais em níveis mais baixos.  Para ratings baixos,
     * escolhe aleatoriamente entre os melhores lances retornados via
     * MultiPV; para ratings altos, usa sempre o melhor lance.
     *
     * @returns {Promise<string>} lance em notação UCI
     */
    async function chooseMoveWithMistakes() {
        const rating = typeof window.aiRating === 'number' ? window.aiRating : 2000;
        const engineColor = currentEngineColor();
        // Primeiro, verifique se há um lance de abertura aleatório para a primeira jogada das pretas.
        const opening = chooseRandomOpeningMove();
        if (opening) return opening;
        // Define uma probabilidade de jogar um lance completamente aleatório
        // com base no rating: quanto mais baixo o rating, maior a chance de
        // escolher um movimento arbitrário (simulando erros humanos).
        function getRandomProbability(r) {
            if (r <= 1000) return 0.8;
            if (r <= 1200) return 0.6;
            if (r <= 1400) return 0.4;
            if (r <= 1600) return 0.2;
            if (r <= 1800) return 0.1;
            return 0;
        }
        const randomProb = getRandomProbability(rating);
        if (Math.random() < randomProb) {
            // Escolhe um lance totalmente aleatório entre os lances legais
            try {
                if (typeof window.generateAllLegalMoves === 'function' && Array.isArray(window.board)) {
                    const legalMoves = window.generateAllLegalMoves(engineColor, window.board);
                    if (legalMoves && legalMoves.length > 0) {
                        const randIndex = Math.floor(Math.random() * legalMoves.length);
                        const mv = legalMoves[randIndex];
                        // Converte o objeto de movimento para notação UCI
                        const fromU = String.fromCharCode(97 + mv.from.col) + (8 - mv.from.row);
                        const toU   = String.fromCharCode(97 + mv.to.col)   + (8 - mv.to.row);
                        let uciString = fromU + toU;
                        // Se for promoção de peão, assume promoção para dama
                        const piece = window.board[mv.from.row][mv.from.col];
                        if (piece && piece.toLowerCase() === 'p' && (mv.to.row === 0 || mv.to.row === 7)) {
                            uciString += 'q';
                        }
                        return uciString;
                    }
                }
            } catch (e) {
                console.error('Erro ao gerar lance aleatório:', e);
            }
            // Se falhar na geração de aleatório, continua para a lógica baseada em Stockfish
        }
        // Número de melhores lances a considerar para randomização de erro menor
        let numChoices;
        if (rating <= 1000) {
            numChoices = 3;
        } else if (rating <= 1600) {
            numChoices = 2;
        } else {
            numChoices = 1;
        }
        // Se for 1, usa sempre o melhor lance
        if (numChoices === 1) {
            return await getBestMoveFromStockfish();
        }
        // Pega múltiplos lances da engine e escolhe aleatoriamente entre eles
        try {
            const hints = await getHintMovesFromStockfish(numChoices);
            if (Array.isArray(hints) && hints.length > 0) {
                const idx = Math.floor(Math.random() * hints.length);
                return hints[idx];
            }
        } catch (e) {
            console.error('Erro ao obter lances múltiplos:', e);
        }
        // Em último caso, retorna o melhor lance
        return await getBestMoveFromStockfish();
    }

    async function makeComputerMove() {
        const engineColor = currentEngineColor();
        // Garante que é a vez da IA jogar e o jogo não acabou
        if (typeof window.gameOver !== 'undefined' && window.gameOver) return;
        if (typeof window.currentTurn !== 'undefined' && window.currentTurn !== engineColor) return;
        // Incrementa o contador de meio-lances
        if (typeof window.ply === 'number') {
            window.ply++;
        }
        // Escolhe o lance de acordo com o rating e possibilidade de erros
        const uciMove = await chooseMoveWithMistakes();
        // Converte UCI para nosso formato
        const moveObj = convertUciToMove(uciMove);
        if (!moveObj || uciMove === '0000') {
            console.error('Stockfish não retornou um lance válido:', uciMove);
            return;
        }
        // Usa a função applyMove se existir; caso contrário, faz um fallback
        if (typeof window.applyMove === 'function') {
            await window.applyMove(moveObj, { actor: 'ai' }, { actor: 'ai' });
        } else {
            // Fallback manual: atualiza tabuleiro e alterna o turno
            const fromR = moveObj.from.row;
            const fromC = moveObj.from.col;
            const toR   = moveObj.to.row;
            const toC   = moveObj.to.col;
            const piece = window.board[fromR][fromC];
            const isKing = piece && piece.toLowerCase() === 'k';
            const isCastle = isKing && Math.abs(toC - fromC) === 2;
            // Se houver promoção, ajusta a peça para maiúscula (brancas) ou minúscula (pretas)
            let newPiece;
            if (moveObj.promotion) {
                // moveObj.promotion é uma letra como 'q', 'r', etc.
                if (piece && piece === piece.toUpperCase()) {
                    // peça original é branca -> promoção em maiúscula
                    newPiece = moveObj.promotion.toUpperCase();
                } else {
                    // peça original é preta -> promoção em minúscula
                    newPiece = moveObj.promotion.toLowerCase();
                }
            } else {
                newPiece = piece;
            }
            // Aplica a promoção ou movimento
            window.board[toR][toC] = newPiece;
            window.board[fromR][fromC] = undefined;
            if (isCastle) {
                if (toC > fromC) {
                    window.board[toR][toC - 1] = window.board[toR][7];
                    window.board[toR][7] = undefined;
                } else {
                    window.board[toR][toC + 1] = window.board[toR][0];
                    window.board[toR][0] = undefined;
                }
            }
            if (Array.isArray(window.moveHistory)) {
                const fromNotation = String.fromCharCode(97 + fromC) + (8 - fromR);
                const toNotation   = String.fromCharCode(97 + toC)   + (8 - toR);
                window.moveHistory.push(fromNotation + toNotation);
                try {
                    console.log('Histórico de lances:', window.moveHistory.join(', '));
                } catch (e) {}
            }
            if (typeof window.renderBoard === 'function') window.renderBoard();
        }

        const humanColor = (typeof window !== 'undefined' && window.humanColor) ? window.humanColor : 'white';
        try {
            if (typeof currentTurn !== 'undefined') {
                currentTurn = humanColor;
            }
        } catch (e) {}
        window.currentTurn = humanColor;
        window.currentBoard = window.board;
        if (typeof window.updateTurnMessage === 'function') {
            window.updateTurnMessage();
        } else if (typeof window.updateGameMessage === 'function') {
            window.updateGameMessage(humanColor === 'white' ? 'Sua vez (Brancas)' : 'Sua vez (Pretas)');
        }
        if (typeof window.announceCheck === 'function') window.announceCheck(humanColor);
    }

    // Exponha a função globalmente para ser chamada pelo main.js
    if (typeof window !== 'undefined') {
        window.makeComputerMove = makeComputerMove;
        // Também exponha a função de dicas para permitir que o jogo mostre
        // sugestões de movimentos sem executá-los.  Esta função retorna
        // uma promessa que resolve com um array de lances em notação UCI.
        window.getHintMovesFromStockfish = getHintMovesFromStockfish;
    }
})();
