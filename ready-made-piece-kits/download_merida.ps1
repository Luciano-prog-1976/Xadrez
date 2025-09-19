# PowerShell - Download Lichess 'Merida' SVGs from lila/public/piece/merida
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path "merida" | Out-Null

$base = "https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/merida"
$map = @{
  "wK"="w_king.svg"; "wQ"="w_queen.svg"; "wR"="w_rook.svg"; "wB"="w_bishop.svg"; "wN"="w_knight.svg"; "wP"="w_pawn.svg";
  "bK"="b_king.svg"; "bQ"="b_queen.svg"; "bR"="b_rook.svg"; "bB"="b_bishop.svg"; "bN"="b_knight.svg"; "bP"="b_pawn.svg"
}

foreach ($k in $map.Keys) {
  $url = "$base/$k.svg"
  $dst = Join-Path "merida" $map[$k]
  Write-Host "→ $($map[$k])"
  Invoke-WebRequest -Uri $url -OutFile $dst -UseBasicParsing
}
Write-Host "Feito! Use pieces_merida.css."
