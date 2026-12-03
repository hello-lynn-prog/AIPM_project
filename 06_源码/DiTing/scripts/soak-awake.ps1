param([double]$Hours = 24)

$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..'))

# An execution-state assertion lasts only while this process runs. It does not
# change the user's Windows power plan or override a manual sleep/lid close.
if ($IsWindows -or $env:OS -eq 'Windows_NT') {
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class DiTingSoakPower {
    [DllImport("kernel32.dll", SetLastError = true)]
    public static extern UInt32 SetThreadExecutionState(UInt32 flags);
}
'@
    $keepAwake = [DiTingSoakPower]::SetThreadExecutionState([uint32]2147483649)
    if ($keepAwake -eq 0) { throw 'Windows 未接受临时防自动睡眠请求；未启动稳定性观察' }
}

try {
    & node --env-file-if-exists=.env --import tsx scripts/soak-check.ts "--hours=$Hours"
    if ($LASTEXITCODE -ne 0) { throw "稳定性观察异常退出：$LASTEXITCODE" }
} finally {
    if ($IsWindows -or $env:OS -eq 'Windows_NT') {
        [void][DiTingSoakPower]::SetThreadExecutionState([uint32]2147483648)
    }
}
