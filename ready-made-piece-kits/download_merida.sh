#!/usr/bin/env bash
set -euo pipefail

# Download Lichess 'Merida' SVGs from the lila repository (public/piece/merida).
# Note: Lichess repo is AGPLv3; individual piece sets may carry their own licenses in subfolders.
# This script saves files under ./merida/ and renames them to w_king.svg, etc.

mkdir -p merida

base_raw="https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/merida"

declare -A map=(
  [wK]=w_king.svg  [wQ]=w_queen.svg  [wR]=w_rook.svg  [wB]=w_bishop.svg  [wN]=w_knight.svg  [wP]=w_pawn.svg
  [bK]=b_king.svg  [bQ]=b_queen.svg  [bR]=b_rook.svg  [bB]=b_bishop.svg  [bN]=b_knight.svg  [bP]=b_pawn.svg
)

for k in "${!map[@]}"; do
  out="${map[$k]}"
  url="${base_raw}/${k}.svg"
  echo "→ ${out}"
  curl -L --fail -o "merida/${out}" "$url"
done

echo "Feito! Aponto o seu CSS para pieces_merida.css."
