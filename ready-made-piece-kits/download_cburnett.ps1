# PowerShell - Download Cburnett SVG pieces from Wikimedia Commons
# License: CC BY-SA 3.0 (attribute "Cburnett" + link to file page).
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path "cburnett" | Out-Null

$base = "https://commons.wikimedia.org/wiki/Special:FilePath"
$items = @(
  @{code="klt"; out="w_king.svg"},   @{code="qlt"; out="w_queen.svg"}, @{code="rlt"; out="w_rook.svg"},
  @{code="blt"; out="w_bishop.svg"}, @{code="nlt"; out="w_knight.svg"}, @{code="plt"; out="w_pawn.svg"},
  @{code="kdt"; out="b_king.svg"},   @{code="qdt"; out="b_queen.svg"}, @{code="rdt"; out="b_rook.svg"},
  @{code="bdt"; out="b_bishop.svg"}, @{code="ndt"; out="b_knight.svg"}, @{code="pdt"; out="b_pawn.svg"}
)

foreach ($i in $items) {
  $url = "$base/Chess_$($i.code)45.svg"
  $dst = Join-Path "cburnett" $i.out
  Write-Host "→ $($i.out)"
  Invoke-WebRequest -Uri $url -OutFile $dst -UseBasicParsing
}
Write-Host "Feito! Use pieces_cburnett.css."
