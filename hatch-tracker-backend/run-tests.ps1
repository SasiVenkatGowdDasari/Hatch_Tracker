# Run in a separate PowerShell process via Run-Backend-Tests.cmd, or directly.
# Only the current process environment is changed, and it is restored in finally.
$ErrorActionPreference = "Stop"
$originalLocation = Get-Location
$backup = @{}
$environmentChanged = $false
$pattern = '^(SPRING_.*|DB_.*|ADMIN_.*|APP_ADMIN_.*|CLOUDINARY_.*|HATCH_VAPID_.*|HATCH_TEST_DB_PASSWORD|JAVA_TOOL_OPTIONS|JDK_JAVA_OPTIONS|_JAVA_OPTIONS|MAVEN_OPTS|MAVEN_ARGS)$'
$ptr = [IntPtr]::Zero
$secure = $null
$exitCode = 1
try {
    Set-Location -LiteralPath $PSScriptRoot
    if (!(Test-Path -LiteralPath ".\mvnw.cmd")) { throw "Maven wrapper not found." }
    if (!(Test-Path -LiteralPath ".\src\test\resources\application-test.properties")) { throw "Test profile missing." }
    $profile = Get-Content -LiteralPath ".\src\test\resources\application-test.properties" -Raw
    if ($profile -notmatch '(?m)^spring\.datasource\.url=jdbc:mysql://localhost:3306/hatch_tracker_test\r?$' -or
        $profile -notmatch '(?m)^spring\.datasource\.username=hatch_test\r?$') {
        throw "Test database URL or username is not the expected isolated local account."
    }

    $service = Get-Service MySQL80 -ErrorAction SilentlyContinue
    if ($service -and $service.Status -ne "Running") {
        throw "MySQL80 is not running. Start the local MySQL service and retry."
    }
    $secure = Read-Host "Enter LOCAL MySQL password for hatch_test (not TiDB)" -AsSecureString
    if ($secure.Length -eq 0) { throw "A local test database password is required." }
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    foreach ($item in @(Get-ChildItem Env: | Where-Object { $_.Name -match $pattern })) {
        $backup[$item.Name] = $item.Value
    }
    $environmentChanged = $true
    foreach ($name in $backup.Keys) {
        [Environment]::SetEnvironmentVariable($name, $null, "Process")
    }
    $env:HATCH_TEST_DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    $ptr = [IntPtr]::Zero
    $secure.Dispose()
    $secure = $null

    $env:SPRING_PROFILES_ACTIVE = "test"
    $env:SPRING_DATASOURCE_URL = "jdbc:mysql://localhost:3306/hatch_tracker_test"
    $env:SPRING_DATASOURCE_USERNAME = "hatch_test"
    $env:SPRING_DATASOURCE_PASSWORD = $env:HATCH_TEST_DB_PASSWORD
    $env:SPRING_JPA_HIBERNATE_DDL_AUTO = "update"
    Write-Host "Database: localhost:3306/hatch_tracker_test | User: hatch_test | Profile: test"
    Write-Host "Running backend tests. No production deployment or Git changes."
    $ErrorActionPreference = "Continue"
    & .\mvnw.cmd clean test 2>&1 | Tee-Object -FilePath ".\backend-test-results.log"
    $exitCode = $LASTEXITCODE
    $ErrorActionPreference = "Stop"
    Write-Host "`nMaven exit code: $exitCode"
    Write-Host "Report: $PSScriptRoot\backend-test-results.log"
} catch {
    Write-Host ("ERROR: " + $_.Exception.Message) -ForegroundColor Red
    $exitCode = 1
} finally {
    if ($ptr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
    if ($secure) { $secure.Dispose() }
    # Restore only if the environment was actually modified.
    if ($environmentChanged) {
        foreach ($item in @(Get-ChildItem Env: | Where-Object { $_.Name -match $pattern })) {
            [Environment]::SetEnvironmentVariable($item.Name, $null, "Process")
        }
        foreach ($name in $backup.Keys) {
            [Environment]::SetEnvironmentVariable($name, $backup[$name], "Process")
        }
    }
    Set-Location $originalLocation
}
exit $exitCode
