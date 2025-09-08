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
        // Cria um novo Worker com o script do Stockfish hospedado em CDN.
        // Esse script é compilado com Emscripten/WebAssembly e já define
        // suas próprias funções onmessage/postMessage; portanto, basta
        // instanciar o worker e usá‑lo diretamente. Se já houver um
        // worker inicializado, reutiliza o existente.
        if (stockfishWorker) return;
        try {
            // Tenta carregar o script do Stockfish a partir de uma URL remota (CDN).  Em contextos
            // "file://" isso pode falhar por restrições de CORS.  Se falhar, será lançada
            // uma exceção que capturamos no bloco catch abaixo.
            stockfishWorker = new Worker('https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js');
        } catch (e) {
            console.warn('Não foi possível carregar o Stockfish a partir do CDN:', e);
            try {
                // Fallback: tenta carregar a partir de um arquivo local "stockfish.js" na
                // mesma pasta.  Você deve fornecer este arquivo no seu projeto para que
                // este fallback funcione.  O arquivo precisa conter a engine Stockfish
                // compilada para WebAssembly (stockfish.js e stockfish.wasm).
                stockfishWorker = new Worker('stockfish.js');
            } catch (err) {
                console.error('Também não foi possível carregar o Stockfish localmente:', err);
                stockfishWorker = null;
            }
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
        const level = typeof window.aiDifficulty === 'number' ? window.aiDifficulty : 4;
        switch (level) {
            case 1: return 2; // nível 1: busca bem rasa
            case 2: return 4; // nível 2: profundidade moderada
            case 3: return 8; // nível 3: mais profunda
            case 4: default: return 12; // nível 4: profundidade alta
        }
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
        // Só considera a primeira jogada das pretas: moveHistory.length === 1 (apenas lance branco).
        const hist = Array.isArray(window.moveHistory) ? window.moveHistory : [];
        if (hist.length !== 1) return null;
        const whiteMove = hist[0];
        // Tabela de respostas de abertura: para cada lance inicial das brancas, forneça
        // uma lista de respostas plausíveis.  Adicione mais lances se desejar.
        const openingResponses = {
            'e2e4': ['e7e5', 'c7c5', 'e7e6', 'c7c6'], // e5 (abertura aberta), Siciliana, Francesa, Caro-Kann
            'd2d4': ['d7d5', 'g8f6', 'g7g6', 'e7e6'], // d5 (Gambito dama), Nf6 (Indiana), g6 (Moderna), e6 (Francesa)
            'c2c4': ['e7e5', 'g8f6', 'c7c5', 'e7e6'], // Inglesa: e5, Nf6, c5, e6
            'g2g3': ['d7d5', 'g8f6', 'e7e5'], // Ataque fianchetto, respostas d5/Nf6/e5
            'f2f4': ['e7e5', 'd7d5'], // Abertura Bird: e5/d5
        };
        const options = openingResponses[whiteMove];
        if (!options) return null;
        // Seleciona uma resposta aleatória
        const idx = Math.floor(Math.random() * options.length);
        return options[idx];
    }

    /**
     * Converte um lance em notação UCI (ex.: "e2e4" ou "e7e8q") em
     * um objeto de movimento compatível com a função applyMove.
     *
     * @param {string} uci - string UCI
     * @returns {{from:{row:number,col:number}, to:{row:number,col:number}, promotion?:string}}
     */
    function convertUciToMove(uci) {
        if (!uci || uci.length < 4) return null;
        const fromFile = uci.charCodeAt(0) - 97;
        const fromRank = 8 - parseInt(uci.charAt(1));
        const toFile = uci.charCodeAt(2) - 97;
        const toRank = 8 - parseInt(uci.charAt(3));
        const move = {
            from: { row: fromRank, col: fromFile },
            to: { row: toRank, col: toFile }
        };
        if (uci.length > 4) {
            move.promotion = uci.charAt(4);
        }
        return move;
    }

    /**
     * Substitui a lógica de movimento da IA pelo Stockfish.  Esta
     * função é chamada pelo jogo quando for a vez das pretas jogarem.
     * Ela obtém o melhor lance do motor e o aplica ao tabuleiro usando
     * applyMove().  Em caso de erro ou se o motor não retornar um
     * lance válido, não faz nada.
     */
    async function makeComputerMove() {
        // Garante que é a vez da IA jogar e o jogo não acabou
        if (typeof window.gameOver !== 'undefined' && window.gameOver) return;
        if (typeof window.currentTurn !== 'undefined' && window.currentTurn !== 'black') return;
        // Incrementa o contador de meio-lances
        if (typeof window.ply === 'number') {
            window.ply++;
        }
        // Antes de consultar o Stockfish, verifique se há um lance de abertura aleatório.
        let uciMove = chooseRandomOpeningMove();
        if (!uciMove) {
            uciMove = await getBestMoveFromStockfish();
        }
        // Converte UCI para nosso formato
        const moveObj = convertUciToMove(uciMove);
        if (!moveObj || uciMove === '0000') {
            console.error('Stockfish não retornou um lance válido:', uciMove);
            return;
        }
        // Usa a função applyMove se existir; caso contrário, faz um fallback
        if (typeof window.applyMove === 'function') {
            // Se o projeto expôs applyMove() globalmente, use-o.  Isso cuidará de
            // roque, en passant, promoção, xeque e alternância de turno.
            window.applyMove(moveObj);
        } else {
            // Fallback: atualiza tabuleiro manualmente e alterna o turno.  É
            // importante atualizar tanto a variável local currentTurn quanto
            // window.currentTurn, pois main.js usa a variável local para
            // determinar se é vez do jogador.  Sem isso, o jogo exibirá
            // "Não é o seu turno!" mesmo após a jogada da IA.
            const piece = window.board[moveObj.from.row][moveObj.from.col];
            window.board[moveObj.to.row][moveObj.to.col] = moveObj.promotion ? moveObj.promotion : piece;
            window.board[moveObj.from.row][moveObj.from.col] = undefined;
            // Registra a jogada no histórico em notação UCI simples
            if (Array.isArray(window.moveHistory)) {
                const fromNotation = String.fromCharCode(97 + moveObj.from.col) + (8 - moveObj.from.row);
                const toNotation   = String.fromCharCode(97 + moveObj.to.col)   + (8 - moveObj.to.row);
                window.moveHistory.push(fromNotation + toNotation);
            }
            // Re-renderiza o tabuleiro, se possível
            if (typeof window.renderBoard === 'function') window.renderBoard();
            // Alterna o turno para as brancas.  Atualize tanto a variável
            // global quanto a local para evitar conflitos com main.js.
            try {
                // Se a variável currentTurn estiver no escopo global, atualize-a.
                if (typeof currentTurn !== 'undefined') {
                    currentTurn = 'white';
                }
            } catch (e) {
                // ignorado
            }
            window.currentTurn = 'white';
            // Mensagem de status
            if (typeof window.updateGameMessage === 'function') window.updateGameMessage('Sua vez (Brancas)');
            // Anuncia xeque, se houver
            if (typeof window.announceCheck === 'function') window.announceCheck('white');
        }
    }

    // Exponha a função globalmente para ser chamada pelo main.js
    if (typeof window !== 'undefined') {
        window.makeComputerMove = makeComputerMove;
    }
})();