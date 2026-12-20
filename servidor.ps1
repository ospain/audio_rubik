# Sirve esta carpeta solo en este equipo (localhost) para que el navegador recuerde el permiso del microfono.
param([int]$Port = 8321, [switch]$NoBrowser)
$root = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\') + '\'
$url = "http://localhost:$Port/"
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'; '.wasm' = 'application/wasm'; '.task' = 'application/octet-stream'; '.woff2' = 'font/woff2'; '.txt' = 'text/plain; charset=utf-8' }
$listener = New-Object Net.HttpListener
$listener.Prefixes.Add($url)
try { $listener.Start() } catch {
  Write-Host "El puerto $Port ya esta en uso. Si el cubo ya estaba abierto, usa $url"
  if (-not $NoBrowser) { Start-Process $url }
  Start-Sleep 4
  exit 1
}
Write-Host "Cubo por voz abierto en $url"
Write-Host 'Deja esta ventana abierta mientras juegas. Cierrala para terminar.'
if (-not $NoBrowser) { Start-Process $url }
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $res = $ctx.Response
  try {
    $name = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    if (-not $name) { $name = 'index.html' }
    $file = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $name))
    $type = $types[[IO.Path]::GetExtension($file).ToLower()]
    if ($type -and $file.StartsWith($root, 'OrdinalIgnoreCase') -and [IO.File]::Exists($file)) {
      $bytes = [IO.File]::ReadAllBytes($file)
      $res.ContentType = $type
      $res.Headers.Add('Cache-Control', 'no-cache')
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
    } else { $res.StatusCode = 404 }
  } catch { try { $res.StatusCode = 500 } catch {} }
  finally { try { $res.Close() } catch {} }
}
