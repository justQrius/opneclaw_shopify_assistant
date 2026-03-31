param(
    [string]$Name = "hermes-proof-wp032",
    [string]$Region = "tor1",
    [string]$Size = "s-4vcpu-8gb",
    [string]$Image = "ubuntu-24-04-x64",
    [int]$SshKeyId = 54675439,
    [string[]]$Tags = @("wp-032", "hermes-proof"),
    [switch]$WaitForActive
)

if (-not $env:DIGITALOCEAN_ACCESS_TOKEN) {
    throw "DIGITALOCEAN_ACCESS_TOKEN is not set"
}

$headers = @{
    Authorization = "Bearer $env:DIGITALOCEAN_ACCESS_TOKEN"
    "Content-Type" = "application/json"
}

$existing = (Invoke-RestMethod -Headers $headers -Uri "https://api.digitalocean.com/v2/droplets").droplets |
    Where-Object { $_.name -eq $Name }

if ($existing) {
    Write-Output "Droplet already exists:"
    $existing | Select-Object id, name, status, size_slug, @{
        Name = "public_ip"
        Expression = { ($_.networks.v4 | Where-Object { $_.type -eq "public" } | Select-Object -ExpandProperty ip_address -First 1) }
    }
    exit 0
}

$requestBody = @{
    name     = $Name
    region   = $Region
    size     = $Size
    image    = $Image
    ssh_keys = @($SshKeyId)
}

if ($Tags.Count -gt 0) {
    $requestBody.tags = $Tags
}

$body = $requestBody | ConvertTo-Json -Depth 4

try {
    $response = Invoke-RestMethod -Method Post -Headers $headers -Uri "https://api.digitalocean.com/v2/droplets" -Body $body
} catch {
    $responseBody = $_.ErrorDetails.Message
    if ($responseBody -like "*tag:create*" -and $requestBody.ContainsKey("tags")) {
        Write-Warning "Droplet token cannot create tags. Retrying without tags."
        $requestBody.Remove("tags")
        $body = $requestBody | ConvertTo-Json -Depth 4
        $response = Invoke-RestMethod -Method Post -Headers $headers -Uri "https://api.digitalocean.com/v2/droplets" -Body $body
    } else {
        throw
    }
}

$droplet = $response.droplet

Write-Output "Created droplet request:"
$droplet | Select-Object id, name, status, size_slug

if (-not $WaitForActive) {
    exit 0
}

for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 5
    $current = (Invoke-RestMethod -Headers $headers -Uri "https://api.digitalocean.com/v2/droplets/$($droplet.id)").droplet
    $publicIp = ($current.networks.v4 | Where-Object { $_.type -eq "public" } | Select-Object -ExpandProperty ip_address -First 1)
    if ($current.status -eq "active" -and $publicIp) {
        Write-Output "Droplet active:"
        [pscustomobject]@{
            id        = $current.id
            name      = $current.name
            status    = $current.status
            size_slug = $current.size_slug
            public_ip = $publicIp
        }
        exit 0
    }
}

throw "Droplet did not become active with a public IP within the wait window"
