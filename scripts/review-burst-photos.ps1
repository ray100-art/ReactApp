Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$records = Get-Content -LiteralPath "$root/artifacts/burst-downloaded.json" -Raw | ConvertFrom-Json
$font = New-Object System.Drawing.Font('Arial', 9)
for ($page = 0; $page -lt [Math]::Ceiling($records.Count / 30); $page++) {
  $canvas = New-Object System.Drawing.Bitmap(1200, 1260)
  $graphics = [System.Drawing.Graphics]::FromImage($canvas)
  $graphics.Clear([System.Drawing.Color]::White)
  for ($slot = 0; $slot -lt 30; $slot++) {
    $index = $page * 30 + $slot
    if ($index -ge $records.Count) { break }
    $record = $records[$index]
    $photo = [System.Drawing.Image]::FromFile("$root/assets/images/products/burst/$($record.slug).jpg")
    $scale = [Math]::Min(230 / $photo.Width, 170 / $photo.Height)
    $x = ($slot % 5) * 240
    $y = [Math]::Floor($slot / 5) * 210
    $graphics.DrawImage($photo, [int]$x, [int]$y, [int]($photo.Width * $scale), [int]($photo.Height * $scale))
    $graphics.DrawString("$($index + 1): $($record.sourceTitle)", $font, [System.Drawing.Brushes]::Black, [System.Drawing.RectangleF]::new($x, $y + 172, 235, 38))
    $photo.Dispose()
  }
  $canvas.Save("$root/artifacts/burst-review-$($page + 1).jpg", [System.Drawing.Imaging.ImageFormat]::Jpeg)
  $graphics.Dispose()
  $canvas.Dispose()
}
$font.Dispose()
