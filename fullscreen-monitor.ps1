param([int]$ParentPid = 0, [long]$SelfHwnd = 0)
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class FS {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  [StructLayout(LayoutKind.Sequential)]
  public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
  [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr h, ref MONITORINFO mi);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern int GetClassName(IntPtr h, StringBuilder name, int max);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
}
"@
$selfMon = [IntPtr]::Zero
if ($SelfHwnd -ne 0) {
  $selfMon = [FS]::MonitorFromWindow([IntPtr]$SelfHwnd, 2)
}
$last = -1
while ($true) {
  $full = 0
  $fg = [FS]::GetForegroundWindow()
  if ($fg -ne [IntPtr]::Zero -and [FS]::IsWindowVisible($fg) -and -not [FS]::IsIconic($fg)) {
    $winPid = 0
    [void][FS]::GetWindowThreadProcessId($fg, [ref]$winPid)
    if ($winPid -ne $ParentPid) {
      $sb = New-Object System.Text.StringBuilder 256
      [void][FS]::GetClassName($fg, $sb, 256)
      $cls = $sb.ToString()
      if ($cls -ne 'Progman' -and $cls -ne 'WorkerW' -and $cls -ne 'Shell_TrayWnd') {
        $r = New-Object FS+RECT
        if ([FS]::GetWindowRect($fg, [ref]$r)) {
          $mon = [FS]::MonitorFromWindow($fg, 2)
          if ($selfMon -eq [IntPtr]::Zero -or $mon -eq $selfMon) {
            $mi = New-Object FS+MONITORINFO
            $mi.cbSize = 40
            if ([FS]::GetMonitorInfo($mon, [ref]$mi)) {
              if ($r.Left -le $mi.rcMonitor.Left + 2 -and $r.Top -le $mi.rcMonitor.Top + 2 -and $r.Right -ge $mi.rcMonitor.Right - 2 -and $r.Bottom -ge $mi.rcMonitor.Bottom - 2) {
                $full = 1
              }
            }
          }
        }
      }
    }
  }
  if ($full -ne $last) {
    Write-Output ("FS " + $full)
    [Console]::Out.Flush()
    $last = $full
  }
  Start-Sleep -Milliseconds 500
}
