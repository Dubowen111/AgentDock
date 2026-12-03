param([int]$Width = 60, [int]$Edge = 2, [long]$RefHwnd = 0, [int]$ParentPid = 0)
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class AB {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  [StructLayout(LayoutKind.Sequential)]
  public struct APPBARDATA {
    public int cbSize;
    public IntPtr hWnd;
    public uint uCallbackMessage;
    public uint uEdge;
    public RECT rc;
    public IntPtr lParam;
  }
  [StructLayout(LayoutKind.Sequential)]
  public struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }
  [DllImport("shell32.dll")] public static extern uint SHAppBarMessage(uint msg, ref APPBARDATA data);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
  [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr mon, ref MONITORINFO mi);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, ref RECT r);
  public static volatile bool StopRequested = false;
  public static volatile int PendingWidth = 0;
  public static int EdgeVal = 2;
  public static int CurWidth = 0;
  public static volatile bool PlaceEnabled = true;
  public static IntPtr Mon = IntPtr.Zero;
  public static string Setup(IntPtr hwnd, int edge, int w, IntPtr refHwnd) {
    EdgeVal = edge;
    Mon = MonitorFromWindow(refHwnd, 2);
    MONITORINFO mi = new MONITORINFO();
    mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
    GetMonitorInfo(Mon, ref mi);
    RECT work = mi.rcWork;
    RECT mon = mi.rcMonitor;
    APPBARDATA abd = new APPBARDATA();
    abd.cbSize = Marshal.SizeOf(typeof(APPBARDATA));
    abd.hWnd = hwnd;
    abd.uCallbackMessage = 0x0401;
    uint n = SHAppBarMessage(0, ref abd);
    abd.uEdge = (uint)edge;
    if (edge == 0) {
      abd.rc.Left = mon.Left;
      abd.rc.Top = work.Top;
      abd.rc.Right = mon.Left + w;
      abd.rc.Bottom = work.Bottom;
    } else {
      abd.rc.Left = mon.Right - w;
      abd.rc.Top = work.Top;
      abd.rc.Right = mon.Right;
      abd.rc.Bottom = work.Bottom;
    }
    SHAppBarMessage(2, ref abd);
    if (edge == 0) {
      abd.rc.Left = mon.Left;
      abd.rc.Right = mon.Left + w;
    } else {
      abd.rc.Left = mon.Right - w;
      abd.rc.Right = mon.Right;
    }
    uint s = SHAppBarMessage(3, ref abd);
    CurWidth = w;
    return "APPBAR new=" + n + " set=" + s + " rc=" + abd.rc.Left + "," + abd.rc.Top + "," + abd.rc.Right + "," + abd.rc.Bottom;
  }
  public static void Place(IntPtr refHwnd) {
    if (refHwnd == IntPtr.Zero || CurWidth <= 0 || !PlaceEnabled) return;
    RECT cur = new RECT();
    if (GetWindowRect(refHwnd, ref cur) && cur.Right - cur.Left > CurWidth + 2) return;
    MONITORINFO mi = new MONITORINFO();
    mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
    GetMonitorInfo(Mon, ref mi);
    RECT work = mi.rcWork;
    RECT mon = mi.rcMonitor;
    int x = EdgeVal == 0 ? mon.Left : mon.Right - CurWidth;
    SetWindowPos(refHwnd, IntPtr.Zero, x, work.Top, CurWidth, work.Bottom - work.Top, 0x0014);
  }
  public static void Apply(IntPtr hwnd, int w) {
    MONITORINFO mi = new MONITORINFO();
    mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
    GetMonitorInfo(Mon, ref mi);
    RECT work = mi.rcWork;
    RECT mon = mi.rcMonitor;
    APPBARDATA abd = new APPBARDATA();
    abd.cbSize = Marshal.SizeOf(typeof(APPBARDATA));
    abd.hWnd = hwnd;
    abd.uEdge = (uint)EdgeVal;
    abd.rc.Left = EdgeVal == 0 ? mon.Left : mon.Right - w;
    abd.rc.Top = work.Top;
    abd.rc.Right = EdgeVal == 0 ? mon.Left + w : mon.Right;
    abd.rc.Bottom = work.Bottom;
    SHAppBarMessage(2, ref abd);
    if (EdgeVal == 0) {
      abd.rc.Left = mon.Left;
      abd.rc.Right = mon.Left + w;
    } else {
      abd.rc.Left = mon.Right - w;
      abd.rc.Right = mon.Right;
    }
    SHAppBarMessage(3, ref abd);
    CurWidth = w;
  }
  public static void Remove(IntPtr hwnd) {
    APPBARDATA abd = new APPBARDATA();
    abd.cbSize = Marshal.SizeOf(typeof(APPBARDATA));
    abd.hWnd = hwnd;
    SHAppBarMessage(1, ref abd);
  }
  public static void WatchStdin() {
    System.Threading.Thread t = new System.Threading.Thread(delegate() {
      try {
        string line;
        while ((line = Console.In.ReadLine()) != null) {
          line = line.Trim();
          if (line == "REMOVE") break;
          if (line == "SUSPEND") { PlaceEnabled = false; continue; }
          if (line == "RESUME") { PlaceEnabled = true; continue; }
          if (line.StartsWith("SET ")) {
            int w;
            if (int.TryParse(line.Substring(4), out w) && w > 0) PendingWidth = w;
          }
        }
      } catch {}
      StopRequested = true;
    });
    t.IsBackground = true;
    t.Start();
  }
}
"@
[void][AB]::SetProcessDPIAware()
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$form = New-Object System.Windows.Forms.Form
$form.FormBorderStyle = 'None'
$form.ShowInTaskbar = $false
$form.StartPosition = 'Manual'
$form.TopMost = $false
$form.Opacity = 0
$form.Bounds = [System.Drawing.Rectangle]::new(0, 0, 1, 1)
$form.Add_FormClosing({
  [AB]::Remove($form.Handle)
  if ($script:timer) { $script:timer.Stop() }
  if ($script:placeTimer) { $script:placeTimer.Stop() }
})
$form.Show()
Write-Output ([AB]::Setup($form.Handle, $Edge, $Width, [IntPtr]$RefHwnd))
[Console]::Out.Flush()
[void][AB]::Place([IntPtr]$RefHwnd)
[AB]::WatchStdin()
$script:placeTicks = 0
$script:placeTimer = New-Object System.Windows.Forms.Timer
$script:placeTimer.Interval = 16
$script:placeTimer.Add_Tick({
  [AB]::Place([IntPtr]$RefHwnd)
  $script:placeTicks++
  if ($script:placeTicks -ge 60) {
    $script:placeTicks = 0
    $script:placeTimer.Stop()
  }
})
$script:placeTimer.Start()
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 200
$timer.Add_Tick({
  if ([AB]::StopRequested) {
    $script:timer.Stop()
    $script:form.Close()
    return
  }
  if ($ParentPid -ne 0) {
    $p = Get-Process -Id $ParentPid -ErrorAction SilentlyContinue
    if (-not $p) {
      $script:timer.Stop()
      $script:form.Close()
      return
    }
  }
  $w = [AB]::PendingWidth
  if ($w -gt 0) {
    [AB]::PendingWidth = 0
    [AB]::Apply($script:form.Handle, $w)
    $script:placeTicks = 0
    $script:placeTimer.Start()
  }
})
$timer.Start()
[void][System.Windows.Forms.Application]::Run($form)
