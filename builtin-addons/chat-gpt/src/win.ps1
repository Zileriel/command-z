param([string]$Mode, [int]$ParentId)
$ErrorActionPreference = 'Stop'

Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class Native {
  [StructLayout(LayoutKind.Sequential)]
  struct MOUSEINPUT { public int dx, dy, data; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)]
  struct KEYBDINPUT { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit)]
  struct UNION { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)]
  struct INPUT { public uint type; public UNION u; }

  [DllImport("user32.dll")] static extern uint SendInput(uint count, INPUT[] inputs, int size);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int key);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr window);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern short VkKeyScanW(char c);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int MessageBoxW(IntPtr owner, string text, string title, uint type);

  static void Send(INPUT input) { SendInput(1, new[] { input }, Marshal.SizeOf(typeof(INPUT))); }
  public static void Mouse(uint flags, int data) {
    var input = new INPUT { type = 0 };
    input.u.mi.flags = flags;
    input.u.mi.data = data;
    Send(input);
  }
  public static void Key(ushort vk, bool up) {
    var input = new INPUT { type = 1 };
    input.u.ki.vk = vk;
    bool extended = (vk >= 0x21 && vk <= 0x2E) || vk == 0x5B;
    input.u.ki.flags = (up ? 2u : 0u) | (extended ? 1u : 0u);
    Send(input);
  }
  public static void Char(char c) {
    var input = new INPUT { type = 1 };
    input.u.ki.scan = c;
    input.u.ki.flags = 4;
    Send(input);
    input.u.ki.flags = 6;
    Send(input);
  }
}
'@

function Read-Payload($line) {
  [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($line))
}

if ($Mode -eq 'confirm') {
  $message = Read-Payload ([Console]::In.ReadLine())
  $previous = [Native]::GetForegroundWindow()
  $answer = [Native]::MessageBoxW([IntPtr]::Zero, $message, 'Command-Z: ChatGPT', 0x50134)
  [void][Native]::SetForegroundWindow($previous)
  if ($answer -eq 6) { 'yes' } else { 'no' }
  exit
}

if ($Mode -eq 'watch') {
  $owner = [Diagnostics.Process]::GetProcessById($ParentId)
  while (-not $owner.HasExited) {
    $down = @(0x11, 0x10, 0x7B) | Where-Object { [Native]::GetAsyncKeyState($_) -band 0x8000 }
    if (@($down).Count -eq 3) { [Console]::Out.WriteLine('stop'); exit }
    Start-Sleep -Milliseconds 50
  }
  exit
}

[void][Native]::SetProcessDPIAware()
Add-Type -AssemblyName System.Windows.Forms, System.Drawing

$screen = [Windows.Forms.Screen]::PrimaryScreen.Bounds
$scale = [Math]::Min(1.0, 1440 / $screen.Width)
$width = [int]($screen.Width * $scale)
$height = [int]($screen.Height * $scale)
$codes = @{
  CTRL = 0x11; CONTROL = 0x11; SHIFT = 0x10; ALT = 0x12; META = 0x5B; WIN = 0x5B; CMD = 0x5B; SUPER = 0x5B
  ENTER = 0x0D; RETURN = 0x0D; ESC = 0x1B; ESCAPE = 0x1B; TAB = 0x09; SPACE = 0x20; BACKSPACE = 0x08
  DELETE = 0x2E; INSERT = 0x2D; HOME = 0x24; END = 0x23; PAGEUP = 0x21; PAGEDOWN = 0x22
  LEFT = 0x25; UP = 0x26; RIGHT = 0x27; DOWN = 0x28
  ARROWLEFT = 0x25; ARROWUP = 0x26; ARROWRIGHT = 0x27; ARROWDOWN = 0x28
}
1..12 | ForEach-Object { $codes["F$_"] = 0x6F + $_ }
$buttons = @{ left = @(0x2, 0x4); right = @(0x8, 0x10); wheel = @(0x20, 0x40); middle = @(0x20, 0x40) }

function Move-To($x, $y) {
  [void][Native]::SetCursorPos([int]($x / $scale), [int]($y / $scale))
}

function Get-Code([string]$name) {
  $upper = $name.ToUpper()
  if ($codes.ContainsKey($upper)) { return $codes[$upper] }
  if ($name.Length -ne 1) { throw "Unsupported key: $name" }
  return [Native]::VkKeyScanW([char]$name.ToLower()) -band 0xFF
}

function Get-Screenshot {
  $full = New-Object Drawing.Bitmap $screen.Width, $screen.Height
  $graphics = [Drawing.Graphics]::FromImage($full)
  $graphics.CopyFromScreen($screen.Location, [Drawing.Point]::Empty, $screen.Size)
  $small = New-Object Drawing.Bitmap $full, $width, $height
  $stream = New-Object IO.MemoryStream
  $small.Save($stream, [Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose(); $full.Dispose(); $small.Dispose()
  [Convert]::ToBase64String($stream.ToArray())
}

while ($null -ne ($line = [Console]::In.ReadLine())) {
  try {
    $c = Read-Payload $line | ConvertFrom-Json
    $result = 'done'
    switch ($c.op) {
      'info' { $result = "$width $height" }
      'screenshot' { $result = Get-Screenshot }
      'move' { Move-To $c.x $c.y }
      'click' {
        $button = $buttons[$c.button]
        if (-not $button) { throw "Unsupported button: $($c.button)" }
        Move-To $c.x $c.y
        1..$c.count | ForEach-Object {
          [Native]::Mouse($button[0], 0); [Native]::Mouse($button[1], 0)
        }
      }
      'drag' {
        Move-To $c.path[0][0] $c.path[0][1]
        [Native]::Mouse(0x2, 0)
        foreach ($point in $c.path) { Move-To $point[0] $point[1]; Start-Sleep -Milliseconds 30 }
        [Native]::Mouse(0x4, 0)
      }
      'scroll' {
        Move-To $c.x $c.y
        if ($c.scrollY) { [Native]::Mouse(0x800, [int](-1.2 * $c.scrollY)) }
        if ($c.scrollX) { [Native]::Mouse(0x1000, [int](1.2 * $c.scrollX)) }
      }
      'type' {
        foreach ($char in $c.text.ToCharArray()) {
          if ($char -eq "`r") { continue }
          if ($char -eq "`n") { [Native]::Key(0x0D, $false); [Native]::Key(0x0D, $true) }
          else { [Native]::Char($char) }
        }
      }
      'key' {
        $keys = @($c.keys | ForEach-Object { Get-Code $_ })
        foreach ($key in $keys) { [Native]::Key($key, $false) }
        [array]::Reverse($keys)
        foreach ($key in $keys) { [Native]::Key($key, $true) }
      }
      default { throw "Unknown operation: $($c.op)" }
    }
    [Console]::Out.WriteLine("ok $result")
  } catch {
    [Console]::Out.WriteLine("err $($_.Exception.Message -replace '\s+', ' ')")
  }
}