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
    // Reaproveitamos um único worker para todas as consultas ao motor.
    // Isso evita recriar a engine em toda dica/revisão, reduzindo a
    // latência e a quantidade de mensagens repetidas no console.
    let stockfishWorker = null;
    let stockfishReadyPromise = null;
    let stockfishQueue = Promise.resolve();
    const stockfishAnalysisCache = new Map();
    const STOCKFISH_CACHE_LIMIT = 96;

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
        if (stockfishWorker) return stockfishWorker;
        try {
            stockfishWorker = new Worker('../AI/stockfish.js');
        } catch (e) {
            console.error('Erro ao inicializar o Web Worker do Stockfish:', e);
            stockfishWorker = null;
        }
        return stockfishWorker;
    }

    function cloneAnalysisValue(value) {
        if (Array.isArray(value)) return value.slice();
        return value;
    }

    function getCachedAnalysis(cacheKey) {
        if (!cacheKey || !stockfishAnalysisCache.has(cacheKey)) return null;
        const cached = stockfishAnalysisCache.get(cacheKey);
        stockfishAnalysisCache.delete(cacheKey);
        stockfishAnalysisCache.set(cacheKey, cached);
        return cloneAnalysisValue(cached);
    }

    function setCachedAnalysis(cacheKey, value) {
        if (!cacheKey) return;
        stockfishAnalysisCache.delete(cacheKey);
        stockfishAnalysisCache.set(cacheKey, cloneAnalysisValue(value));
        while (stockfishAnalysisCache.size > STOCKFISH_CACHE_LIMIT) {
            const oldestKey = stockfishAnalysisCache.keys().next().value;
            if (typeof oldestKey === 'undefined') break;
            stockfishAnalysisCache.delete(oldestKey);
        }
    }

    function queueStockfishTask(task) {
        const run = stockfishQueue.then(task, task);
        stockfishQueue = run.catch(() => {});
        return run;
    }

    function ensureStockfishReady() {
        const worker = initStockfish();
        if (!worker) return Promise.resolve(false);
        if (stockfishReadyPromise) return stockfishReadyPromise;

        stockfishReadyPromise = new Promise((resolve) => {
            let settled = false;
            const finish = (ok) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                worker.onmessage = null;
                resolve(ok);
            };
            const timer = setTimeout(() => finish(true), 1200);
            worker.onmessage = function(event) {
                const line = event.data;
                if (typeof line === 'string' && line.startsWith('uciok')) {
                    finish(true);
                }
            };
            worker.postMessage('uci');
        });

        return stockfishReadyPromise;
    }

    function buildAnalysisCacheKey(kind, positionCmd, extras = {}) {
        return JSON.stringify({
            kind,
            position: positionCmd,
            extras
        });
    }

    function runStockfishAnalysis({
        cacheKey = '',
        positionCmd = buildPositionCommand(),
        multiPV = 1,
        moveTime = 0,
        depth = getSearchDepth(),
        timeoutMs = 5000,
        fallbackValue = [],
        createCollector
    }) {
        const cached = getCachedAnalysis(cacheKey);
        if (cached !== null) {
            return Promise.resolve(cached);
        }

        return queueStockfishTask(async () => {
            const worker = initStockfish();
            if (!worker) {
                return cloneAnalysisValue(fallbackValue);
            }
            await ensureStockfishReady();

            return new Promise((resolve) => {
                const collector = createCollector();
                let settled = false;
                let stopTimer = null;
                let forceFinishTimer = null;

                const finish = () => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(stopTimer);
                    clearTimeout(forceFinishTimer);
                    worker.onmessage = null;
                    const result = cloneAnalysisValue(collector.getResult());
                    setCachedAnalysis(cacheKey, result);
                    resolve(result);
                };

                worker.onmessage = function(event) {
                    const line = event.data;
                    if (typeof line !== 'string') return;
                    if (collector.onLine(line)) {
                        finish();
                    }
                };

                worker.postMessage('ucinewgame');
                worker.postMessage('setoption name MultiPV value ' + Math.max(1, multiPV));
                worker.postMessage(positionCmd);
                worker.postMessage(moveTime > 0 ? 'go movetime ' + moveTime : 'go depth ' + depth);

                stopTimer = setTimeout(() => {
                    try {
                        worker.postMessage('stop');
                    } catch (_) {}
                    forceFinishTimer = setTimeout(finish, 150);
                }, timeoutMs);
            });
        });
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
        const positionCmd = buildPositionCommand();
        const depth = getSearchDepth();
        const cacheKey = buildAnalysisCacheKey('bestmove', positionCmd, { depth });
        return runStockfishAnalysis({
            cacheKey,
            positionCmd,
            depth,
            timeoutMs: 5000,
            fallbackValue: '0000',
            createCollector() {
                let bestMove = '0000';
                let pvMove = '0000';
                return {
                    onLine(line) {
                        if (line.startsWith('info')) {
                            const tokens = line.split(' ');
                            const pvIdx = tokens.indexOf('pv');
                            if (pvIdx !== -1 && pvIdx + 1 < tokens.length) {
                                const move = tokens[pvIdx + 1];
                                if (/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(move)) {
                                    pvMove = move;
                                }
                            }
                            return false;
                        }
                        if (line.startsWith('bestmove')) {
                            const parts = line.split(' ');
                            bestMove = parts[1] || pvMove || '0000';
                            return true;
                        }
                        return false;
                    },
                    getResult() {
                        return bestMove !== '0000' ? bestMove : (pvMove || '0000');
                    }
                };
            }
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
        const positionCmd = buildPositionCommand();
        const depth = getSearchDepth();
        const cacheKey = buildAnalysisCacheKey('hints', positionCmd, { depth, numHints });
        return runStockfishAnalysis({
            cacheKey,
            positionCmd,
            depth,
            multiPV: numHints,
            timeoutMs: 8000,
            fallbackValue: [],
            createCollector() {
                const movesMap = new Map();
                let bestMove = '';
                return {
                    onLine(line) {
                        if (line.startsWith('info')) {
                            const tokens = line.split(' ');
                            const mpvIdx = tokens.indexOf('multipv');
                            const pvIdx = tokens.indexOf('pv');
                            if (mpvIdx !== -1 && pvIdx !== -1 && mpvIdx + 1 < tokens.length && pvIdx + 1 < tokens.length) {
                                const mpv = parseInt(tokens[mpvIdx + 1], 10);
                                const move = tokens[pvIdx + 1];
                                if (mpv && /^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(move)) {
                                    movesMap.set(mpv, move);
                                }
                            }
                            return false;
                        }
                        if (line.startsWith('bestmove')) {
                            const parts = line.split(' ');
                            bestMove = parts[1] || '';
                            return true;
                        }
                        return false;
                    },
                    getResult() {
                        const result = [];
                        const keys = Array.from(movesMap.keys()).sort((a, b) => a - b);
                        for (const key of keys) {
                            if (result.length >= numHints) break;
                            const move = movesMap.get(key);
                            if (move && result.indexOf(move) === -1) {
                                result.push(move);
                            }
                        }
                        if (bestMove && result.indexOf(bestMove) === -1) {
                            result.unshift(bestMove);
                        }
                        return result.slice(0, numHints);
                    }
                };
            }
        });
    }

    function getPrincipalVariationFromStockfish(maxPlies = 4, moveTime = 900) {
        const positionCmd = buildPositionCommand();
        const depth = getSearchDepth();
        const cacheKey = buildAnalysisCacheKey('pv', positionCmd, { depth, maxPlies, moveTime });
        return runStockfishAnalysis({
            cacheKey,
            positionCmd,
            depth,
            multiPV: 1,
            moveTime,
            timeoutMs: Math.max(1600, moveTime + 500),
            fallbackValue: [],
            createCollector() {
                let pvMoves = [];
                return {
                    onLine(line) {
                        if (line.startsWith('info')) {
                            const tokens = line.split(' ');
                            const mpvIdx = tokens.indexOf('multipv');
                            if (mpvIdx !== -1 && tokens[mpvIdx + 1] !== '1') return false;
                            const pvIdx = tokens.indexOf('pv');
                            if (pvIdx !== -1 && pvIdx + 1 < tokens.length) {
                                pvMoves = tokens
                                    .slice(pvIdx + 1)
                                    .filter(token => /^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(token))
                                    .slice(0, maxPlies);
                            }
                            return false;
                        }
                        return line.startsWith('bestmove');
                    },
                    getResult() {
                        return pvMoves.slice(0, maxPlies);
                    }
                };
            }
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
        window.getBestMoveFromStockfish = getBestMoveFromStockfish;
        window.getHintMovesFromStockfish = getHintMovesFromStockfish;
        window.getPrincipalVariationFromStockfish = getPrincipalVariationFromStockfish;
    }
})();
