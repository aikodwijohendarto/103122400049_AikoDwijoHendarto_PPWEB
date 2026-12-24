param(
  [Parameter(Mandatory = $true)]
  [string[]]$DocxPaths
)

$word = $null
try {
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0

  foreach ($p in $DocxPaths) {
    $full = (Resolve-Path $p).Path
    $pdf = [System.IO.Path]::ChangeExtension($full, '.pdf')
    $doc = $word.Documents.Open($full, $false, $true)
    try {
      # 17 = wdExportFormatPDF
      $doc.ExportAsFixedFormat($pdf, 17)
      Write-Host "Exported PDF: $pdf"
    } finally {
      $doc.Close($false)
    }
  }
} finally {
  if ($word) {
    $word.Quit()
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null
  }
}
