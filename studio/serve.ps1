param([int]$Port = 8790)
# Shows the 3D studio on this PC only, and saves the videos and pictures it makes into output\society3d.
$root = $PSScriptRoot
$dest = Join-Path (Split-Path $root) 'output\society3d'
New-Item -ItemType Directory -Force $dest | Out-Null
$types = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.json' = 'application/json; charset=utf-8'; '.wav' = 'audio/wav'; '.mp4' = 'video/mp4'; '.png' = 'image/png' }
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
"studio ready on http://localhost:$Port"
while ($listener.IsListening) {
  $ctx = $listener.GetContext(); $req = $ctx.Request; $res = $ctx.Response
  try {
    if ($req.HttpMethod -eq 'POST' -and $req.Url.AbsolutePath -eq '/save' -and $req.Headers['Origin'] -eq "http://localhost:$Port") {
      $name = [IO.Path]::GetFileName($req.QueryString['name'])
      if ($name -match '^[\w-]+\.(png|jpg|mp4|wav)$') {
        $file = [IO.File]::Create((Join-Path $dest $name)); $req.InputStream.CopyTo($file); $file.Close(); "saved $name"
      } else { $res.StatusCode = 400 }
    } else {
      $rel = $req.Url.AbsolutePath.TrimStart('/'); if (-not $rel) { $rel = 'index.html' }
      $path = [IO.Path]::GetFullPath((Join-Path $root $rel))
      if ($path.StartsWith($root + '\') -and (Test-Path $path -PathType Leaf)) {
        $bytes = [IO.File]::ReadAllBytes($path); $type = $types[[IO.Path]::GetExtension($path)]; if (-not $type) { $type = 'application/octet-stream' }
        $res.ContentType = $type; $res.Headers['Cache-Control'] = 'no-store'; $res.OutputStream.Write($bytes, 0, $bytes.Length)
      } else { $res.StatusCode = 404 }
    }
  } catch { "problem: $($_.Exception.Message)" } finally { try { $res.Close() } catch {} }
}
