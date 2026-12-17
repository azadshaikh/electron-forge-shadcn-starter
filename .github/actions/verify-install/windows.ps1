# This job trusts a disposable certificate only on a fresh hosted test machine.
$ErrorActionPreference = 'Stop'
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:RUNNER_OS -ne 'Windows') {
  throw 'Use a disposable GitHub-hosted Windows runner.'
}
$package = @(Get-ChildItem -LiteralPath out/make/msix -Filter '*.msix' -File -Recurse)
if ($package.Count -ne 1) { throw 'Expected one MSIX' }
$kit = Get-ChildItem -Path 'C:\Program Files (x86)\Windows Kits\10\bin\10.*\x64\makeappx.exe' |
  Sort-Object { [version]$_.Directory.Parent.Name } -Descending | Select-Object -First 1
if (!$kit) { throw 'Missing Windows SDK' }
$sign = Join-Path $kit.DirectoryName 'signtool.exe'
$temp = New-Item -ItemType Directory -Path (Join-Path $env:RUNNER_TEMP ([guid]::NewGuid().ToString()))
$original = Join-Path $temp 'original.msix'
$upgrade = Join-Path $temp 'upgrade.msix'
$unpacked = Join-Path $temp 'unpacked'
Copy-Item -LiteralPath $package[0].FullName -Destination $original
& $kit.FullName unpack /p $original /d $unpacked /nv | Out-Null
if ($LASTEXITCODE) { throw 'Unpack failed' }
$manifest = Join-Path $unpacked 'AppxManifest.xml'
[xml]$app = Get-Content -Raw -LiteralPath $manifest
$id = $app.Package.Identity.Name
$publisher = $app.Package.Identity.Publisher
$config = Get-Content -Raw -LiteralPath app.config.json | ConvertFrom-Json
if ($id -ne $config.id -or (Get-AppxPackage -Name $id)) { throw 'Unexpected existing identity' }
$product = Get-Content -Raw -LiteralPath package.json | ConvertFrom-Json
if ($app.Package.Properties.DisplayName -ne $product.productName) { throw 'Unexpected display name' }
if ($config.features.deepLinks -and $app.Package.Applications.Application.Extensions.Extension.Protocol.Name -ne $config.scheme) {
  throw 'Unexpected protocol handler'
}
foreach ($asset in 'icon.png', 'Square44x44Logo.png', 'Square150x150Logo.png') {
  $actual = Get-FileHash -LiteralPath (Join-Path $unpacked "assets\$asset")
  $expected = Get-FileHash -LiteralPath "assets\generated\msix\$asset"
  if ($actual.Hash -ne $expected.Hash) { throw "Unexpected MSIX artwork for $asset" }
}
if ($config.features.launchAtLogin -and $app.Package.Applications.Application.Extensions.Extension.StartupTask.Enabled -ne 'false') {
  throw 'Login launch must be opt-in'
}
$initial = [version]$app.Package.Identity.Version
$next = [version]::new($initial.Major, $initial.Minor, $initial.Build, $initial.Revision + 1)
$app.Package.Identity.Version = $next.ToString()
$app.Save($manifest)
& $kit.FullName pack /d $unpacked /p $upgrade /o | Out-Null
if ($LASTEXITCODE) { throw 'Repack failed' }

$cert = New-SelfSignedCertificate -Type Custom -Subject $publisher -KeyUsage DigitalSignature `
  -KeyExportPolicy NonExportable -CertStoreLocation 'Cert:\CurrentUser\My' `
  -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}') -NotAfter (Get-Date).AddDays(1)
$trusted = 'Cert:\LocalMachine\TrustedPeople\' + $cert.Thumbprint
try {
  $public = Export-Certificate -Cert $cert -FilePath (Join-Path $temp 'test.cer')
  Import-Certificate -FilePath $public.FullName -CertStoreLocation 'Cert:\LocalMachine\TrustedPeople' | Out-Null
  foreach ($file in @($original, $upgrade)) {
    & $sign sign /fd SHA256 /sha1 $cert.Thumbprint $file
    if ($LASTEXITCODE) { throw 'MSIX signing failed' }
    & $sign verify /pa $file
    if ($LASTEXITCODE) { throw 'MSIX verification failed' }
  }
  Add-AppxPackage -Path $original
  $installed = Get-AppxPackage -Name $id
  if (!$installed -or [version]$installed.Version -ne $initial) { throw 'Unexpected installed version' }
  $archive = Join-Path $installed.InstallLocation 'app\resources\app.asar'
  if ((Get-FileHash -LiteralPath $archive).Hash -ne (Get-FileHash -LiteralPath (Join-Path $unpacked 'app\resources\app.asar')).Hash) {
    throw 'Installed payload mismatch'
  }
  Add-AppxPackage -Path $upgrade
  if ([version](Get-AppxPackage -Name $id).Version -ne $next) { throw 'Upgrade failed' }
  try {
    Add-AppxPackage -Path $original -ErrorAction Stop
    throw 'Unexpectedly allowed an older MSIX'
  } catch {
    if (($_ | Out-String) -notmatch '80073D06|higher version|newer version') { throw }
  }
  if ([version](Get-AppxPackage -Name $id).Version -ne $next) { throw 'Upgrade was lost' }
  Write-Output "Temporary test signature verified. Installed $initial, upgraded to $next and rejected downgrade."
} finally {
  try {
    Get-AppxPackage -Name $id | Remove-AppxPackage
  } finally {
    if (Test-Path -LiteralPath $trusted) { Remove-Item -LiteralPath $trusted }
    Remove-Item -LiteralPath ('Cert:\CurrentUser\My\' + $cert.Thumbprint) -DeleteKey
  }
}
if (Get-AppxPackage -Name $id) { throw 'Uninstall failed' }
Write-Output 'Test package and certificate removed.'
