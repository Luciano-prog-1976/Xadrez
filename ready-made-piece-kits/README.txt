# Ready‑made Chess Piece Kits

Este pacote prepara dois conjuntos populares para baixar e usar com o seu tabuleiro:

1) **Cburnett (Wikimedia Commons, CC BY‑SA 3.0)**  
   - Script: `download_cburnett.sh` (Linux/macOS) ou `download_cburnett.ps1` (Windows PowerShell).  
   - Baixa 12 SVGs originais (fundo transparente, 45px) direto do Wikimedia e **renomeia** para:
     `w_king.svg, w_queen.svg, w_rook.svg, w_bishop.svg, w_knight.svg, w_pawn.svg` e as pretas `b_*`.  
   - CSS: `pieces_cburnett.css` mapeia as classes `.sprite-*` (wk, wq, ..., bp) para esses arquivos.

2) **Lichess “Merida”**  
   - Script: `download_merida.sh` (Linux/macOS) ou `download_merida.ps1` (Windows PowerShell).  
   - Baixa 12 SVGs do repositório `lichess-org/lila` (pasta `public/piece/merida`) e renomeia como acima.  
   - CSS: `pieces_merida.css` mapeia as classes `.sprite-*` para os arquivos baixados.

## Como usar no seu projeto
1. Execute **um** dos scripts para baixar o set (ele criará `./cburnett/` ou `./merida/` com os SVGs).  
2. No seu `index.html`, referencie o CSS correspondente **após** o seu CSS base:
   ```html
   <link rel="stylesheet" href="pieces_cburnett.css">
   <!-- ou -->
   <link rel="stylesheet" href="pieces_merida.css">
   ```
3. O seu `sliding-move.js` já usa as classes `.sprite-wk`, `.sprite-bq`, etc — então as peças aparecerão automaticamente.

## Licenças (resumo)
- **Cburnett (Wikimedia Commons)**: CC BY‑SA 3.0 — exige **atribuição** e **compartilhar igual** (coloque créditos, ex.: “Pieces by Cburnett (CC BY‑SA 3.0)”).  
- **Lichess / “Merida”**: o repo é **AGPL‑3.0**; alguns sets têm licença própria nas subpastas (verifique arquivos `LICENSE`/`README`).

## Dicas
- Se usar bundler/CDN, mantenha os SVGs como arquivos externos para economizar bundle.  
- Para alta nitidez, evite rasterizar; use os SVGs diretamente como background.  
- Se quiser fallback PNG, você pode converter os SVGs com `rsvg-convert` ou `inkscape --export-type=png`.

— Gerado automaticamente para o seu projeto de xadrez.