#!/usr/bin/env bash
set -euo pipefail

# Download Cburnett SVG chess pieces (transparent background, 45px originals) from Wikimedia Commons.
# License: CC BY-SA 3.0 (attribute "Cburnett" + link to file page).
# Files land in ./cburnett/ renamed to w_king.svg, b_queen.svg, etc.

mkdir -p cburnett

base_url="https://commons.wikimedia.org/wiki/Special:FilePath"

declare -a items=(
  "klt w_king.svg"   "qlt w_queen.svg" "rlt w_rook.svg" "blt w_bishop.svg" "nlt w_knight.svg" "plt w_pawn.svg"
  "kdt b_king.svg"   "qdt b_queen.svg" "rdt b_rook.svg" "bdt b_bishop.svg" "ndt b_knight.svg" "pdt b_pawn.svg"
)

for pair in "${items[@]}"; do
  code="${pair%% *}"; out="${pair#* }"
  url="${base_url}/Chess_${code}45.svg"
  echo "→ ${out}"
  curl -L --fail -o "cburnett/${out}" "$url"
done

echo "Feito! Aponto o seu CSS para pieces_cburnett.css."
