using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace OpenHrPanel
{
    internal static class NativeJob
    {
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
        private static extern IntPtr CreateJobObject(IntPtr lpJobAttributes, string lpName);

        [DllImport("kernel32.dll")]
        private static extern bool SetInformationJobObject(IntPtr hJob, int infoType, IntPtr lpJobObjectInfo, uint cbJobObjectInfoLength);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);

        private const int JobObjectExtendedLimitInformation = 9;
        private const uint JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE = 0x2000;

        [StructLayout(LayoutKind.Sequential)]
        private struct JOBOBJECT_BASIC_LIMIT_INFORMATION
        {
            public long PerProcessUserTimeLimit;
            public long PerJobUserTimeLimit;
            public uint LimitFlags;
            public UIntPtr MinimumWorkingSetSize;
            public UIntPtr MaximumWorkingSetSize;
            public uint ActiveProcessLimit;
            public UIntPtr Affinity;
            public uint PriorityClass;
            public uint SchedulingClass;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct IO_COUNTERS
        {
            public ulong ReadOperationCount;
            public ulong WriteOperationCount;
            public ulong OtherOperationCount;
            public ulong ReadTransferCount;
            public ulong WriteTransferCount;
            public ulong OtherTransferCount;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION
        {
            public JOBOBJECT_BASIC_LIMIT_INFORMATION BasicLimitInformation;
            public IO_COUNTERS IoInfo;
            public UIntPtr ProcessMemoryLimit;
            public UIntPtr JobMemoryLimit;
            public UIntPtr PeakProcessMemoryUsed;
            public UIntPtr PeakJobMemoryUsed;
        }

        private static IntPtr _jobHandle = IntPtr.Zero;

        public static void EnsureInitialized()
        {
            if (_jobHandle != IntPtr.Zero) return;
            _jobHandle = CreateJobObject(IntPtr.Zero, null);
            if (_jobHandle == IntPtr.Zero) return;

            var info = new JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
            info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            int length = Marshal.SizeOf(typeof(JOBOBJECT_EXTENDED_LIMIT_INFORMATION));
            IntPtr ptr = Marshal.AllocHGlobal(length);
            try
            {
                Marshal.StructureToPtr(info, ptr, false);
                SetInformationJobObject(_jobHandle, JobObjectExtendedLimitInformation, ptr, (uint)length);
            }
            finally
            {
                Marshal.FreeHGlobal(ptr);
            }
        }

        public static void Attach(Process proc)
        {
            if (_jobHandle == IntPtr.Zero || proc == null) return;
            try { AssignProcessToJobObject(_jobHandle, proc.Handle); } catch { }
        }
    }

    public class MainForm : Form
    {
        private readonly string _appDir;
        private readonly string _dataDir;
        private string _serverExePath;
        private Process _serverProc;
        private DateTime? _startedAt;
        private bool _exiting = false;
        private bool _trayHintShown = false;

        private readonly Label _statusBadge;
        private readonly Label _urlLabel;
        private readonly Label _uptimeLabel;
        private readonly NumericUpDown _portInput;
        private readonly Button _btnStart;
        private readonly Button _btnStop;
        private readonly Button _btnRestart;
        private readonly Button _btnBrowser;
        private readonly Button _btnCopyLan;
        private readonly Button _btnDataDir;
        private readonly CheckBox _chkStartup;
        private readonly TextBox _logBox;
        private readonly NotifyIcon _trayIcon;
        private readonly System.Windows.Forms.Timer _uptimeTimer;

        private const string StartupRegPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
        private const string StartupRegName = "openHRServer";

        public MainForm()
        {
            _appDir = AppDomain.CurrentDomain.BaseDirectory;
            _dataDir = Path.Combine(_appDir, "data");
            Directory.CreateDirectory(_dataDir);

            Text = "openHR Server Control Panel";
            Width = 760;
            Height = 560;
            MinimumSize = new Size(680, 480);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(248, 250, 252);
            Font = new Font("Segoe UI", 9.5f);

            try
            {
                Icon = Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
            }
            catch { }

            // Top navy header
            var header = new Panel
            {
                Dock = DockStyle.Top,
                Height = 68,
                BackColor = Color.FromArgb(16, 41, 61),
                Padding = new Padding(18, 12, 18, 12)
            };

            var titleLbl = new Label
            {
                Text = "openHR Server",
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 14f, FontStyle.Bold),
                AutoSize = true,
                Location = new Point(18, 12)
            };

            _urlLabel = new Label
            {
                Text = "http://localhost:8787",
                ForeColor = Color.FromArgb(148, 163, 184),
                Font = new Font("Segoe UI", 9f),
                AutoSize = true,
                Location = new Point(19, 39)
            };

            _statusBadge = new Label
            {
                Text = "STOPPED",
                ForeColor = Color.White,
                BackColor = Color.FromArgb(100, 116, 139),
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                TextAlign = ContentAlignment.MiddleCenter,
                Size = new Size(92, 26),
                Anchor = AnchorStyles.Top | AnchorStyles.Right,
                Location = new Point(Width - 132, 14)
            };

            _uptimeLabel = new Label
            {
                Text = "Uptime: --",
                ForeColor = Color.FromArgb(203, 213, 225),
                Font = new Font("Segoe UI", 8f),
                AutoSize = false,
                TextAlign = ContentAlignment.MiddleRight,
                Size = new Size(160, 18),
                Anchor = AnchorStyles.Top | AnchorStyles.Right,
                Location = new Point(Width - 200, 42)
            };

            header.Controls.AddRange(new Control[] { titleLbl, _urlLabel, _statusBadge, _uptimeLabel });

            // Toolbar panel
            var controlsPanel = new Panel
            {
                Dock = DockStyle.Top,
                Height = 96,
                BackColor = Color.White,
                Padding = new Padding(16, 12, 16, 10)
            };
            controlsPanel.Paint += (s, e) =>
            {
                using (var pen = new Pen(Color.FromArgb(226, 232, 240)))
                    e.Graphics.DrawLine(pen, 0, controlsPanel.Height - 1, controlsPanel.Width, controlsPanel.Height - 1);
            };

            _btnStart = MakeButton("Start", Color.FromArgb(15, 118, 110), Color.White, 16, 12, 86);
            _btnStop = MakeButton("Stop", Color.FromArgb(225, 29, 72), Color.White, 108, 12, 78);
            _btnRestart = MakeButton("Restart", Color.FromArgb(30, 41, 59), Color.White, 192, 12, 86);
            _btnBrowser = MakeButton("Open in Browser", Color.FromArgb(16, 41, 61), Color.White, 292, 12, 136);
            _btnCopyLan = MakeButton("Copy LAN URL", Color.FromArgb(241, 245, 249), Color.FromArgb(15, 23, 42), 434, 12, 118);
            _btnDataDir = MakeButton("Data Folder", Color.FromArgb(241, 245, 249), Color.FromArgb(15, 23, 42), 558, 12, 104);

            var lblPort = new Label
            {
                Text = "Port:",
                AutoSize = true,
                Location = new Point(16, 58),
                ForeColor = Color.FromArgb(71, 85, 105),
                Font = new Font("Segoe UI", 9f, FontStyle.Bold)
            };

            _portInput = new NumericUpDown
            {
                Minimum = 1024,
                Maximum = 65535,
                Value = LoadSavedPort(),
                Location = new Point(56, 55),
                Width = 76
            };

            _chkStartup = new CheckBox
            {
                Text = "Start with Windows",
                AutoSize = true,
                Location = new Point(152, 57),
                Checked = IsStartupEnabled(),
                ForeColor = Color.FromArgb(51, 65, 85)
            };

            var btnClearLogs = MakeButton("Clear Logs", Color.FromArgb(241, 245, 249), Color.FromArgb(71, 85, 105), 558, 52, 104);
            btnClearLogs.Height = 28;
            btnClearLogs.Click += (s, e) => _logBox.Clear();

            controlsPanel.Controls.AddRange(new Control[]
            {
                _btnStart, _btnStop, _btnRestart, _btnBrowser, _btnCopyLan, _btnDataDir,
                lblPort, _portInput, _chkStartup, btnClearLogs
            });

            // Log output area
            var logContainer = new Panel
            {
                Dock = DockStyle.Fill,
                Padding = new Padding(16, 12, 16, 16),
                BackColor = Color.FromArgb(248, 250, 252)
            };

            _logBox = new TextBox
            {
                Dock = DockStyle.Fill,
                Multiline = true,
                ReadOnly = true,
                ScrollBars = ScrollBars.Vertical,
                BackColor = Color.FromArgb(15, 23, 42),
                ForeColor = Color.FromArgb(226, 232, 240),
                Font = new Font("Consolas", 9.5f),
                BorderStyle = BorderStyle.FixedSingle
            };
            logContainer.Controls.Add(_logBox);

            Controls.Add(logContainer);
            Controls.Add(controlsPanel);
            Controls.Add(header);

            // Wire actions
            _btnStart.Click += (s, e) => StartServer();
            _btnStop.Click += (s, e) => StopServer();
            _btnRestart.Click += (s, e) => { StopServer(); StartServer(); };
            _btnBrowser.Click += (s, e) => OpenBrowser();
            _btnCopyLan.Click += (s, e) =>
            {
                var url = GetLanUrl();
                try { Clipboard.SetText(url); AppendLog("[Panel] Copied URL to clipboard: " + url); } catch { }
            };
            _btnDataDir.Click += (s, e) =>
            {
                try { Process.Start("explorer.exe", _dataDir); } catch { }
            };
            _chkStartup.CheckedChanged += (s, e) => SetStartupEnabled(_chkStartup.Checked);

            // System Tray icon
            var trayMenu = new ContextMenuStrip();
            trayMenu.Items.Add("Open Control Panel", null, (s, e) => RestoreFromTray());
            trayMenu.Items.Add("Open in Browser", null, (s, e) => OpenBrowser());
            trayMenu.Items.Add(new ToolStripSeparator());
            trayMenu.Items.Add("Start Server", null, (s, e) => StartServer());
            trayMenu.Items.Add("Stop Server", null, (s, e) => StopServer());
            trayMenu.Items.Add(new ToolStripSeparator());
            trayMenu.Items.Add("Exit (Stop Server)", null, (s, e) => ExitApplication());

            _trayIcon = new NotifyIcon
            {
                Text = "openHR Server",
                Icon = Icon ?? SystemIcons.Application,
                ContextMenuStrip = trayMenu,
                Visible = true
            };
            _trayIcon.DoubleClick += (s, e) => RestoreFromTray();

            _uptimeTimer = new System.Windows.Forms.Timer { Interval = 1000 };
            _uptimeTimer.Tick += (s, e) => UpdateUptime();
            _uptimeTimer.Start();

            FormClosing += (s, e) =>
            {
                if (!_exiting && e.CloseReason == CloseReason.UserClosing)
                {
                    e.Cancel = true;
                    Hide();
                    if (!_trayHintShown)
                    {
                        _trayHintShown = true;
                        _trayIcon.ShowBalloonTip(2500, "openHR Server", "Running in the background. Double-click the tray icon to open.", ToolTipIcon.Info);
                    }
                }
            };

            Shown += (s, e) =>
            {
                UpdateUiState();
                AppendLog("[Panel] Preparing openHR runtime...");
                try
                {
                    _serverExePath = ExtractEmbeddedServer();
                    StartServer();
                }
                catch (Exception ex)
                {
                    AppendLog("[Panel] ERROR: " + ex.Message);
                }
            };
        }

        private static Button MakeButton(string text, Color bg, Color fg, int x, int y, int width)
        {
            var btn = new Button
            {
                Text = text,
                BackColor = bg,
                ForeColor = fg,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                Location = new Point(x, y),
                Size = new Size(width, 32),
                Cursor = Cursors.Hand
            };
            btn.FlatAppearance.BorderSize = bg.R > 220 ? 1 : 0;
            btn.FlatAppearance.BorderColor = Color.FromArgb(203, 213, 225);
            return btn;
        }

        private string ExtractEmbeddedServer()
        {
            var asm = Assembly.GetExecutingAssembly();
            string resName = null;
            foreach (var name in asm.GetManifestResourceNames())
            {
                if (name.EndsWith("openhr-server.exe.gz", StringComparison.OrdinalIgnoreCase))
                {
                    resName = name;
                    break;
                }
            }
            if (resName == null)
            {
                // Fallback if running unpacked next to openhr-server.exe
                var local = Path.Combine(_appDir, "openhr-server.exe");
                if (File.Exists(local)) return local;
                throw new InvalidOperationException("Embedded server runtime not found.");
            }

            string hash;
            using (var s = asm.GetManifestResourceStream(resName))
            using (var sha = SHA256.Create())
            {
                hash = BitConverter.ToString(sha.ComputeHash(s)).Replace("-", "").Substring(0, 12).ToLowerInvariant();
            }

            var runtimeDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "openHR", "runtime", hash
            );
            var exePath = Path.Combine(runtimeDir, "openhr-server.exe");
            if (File.Exists(exePath) && new FileInfo(exePath).Length > 1024 * 1024)
            {
                return exePath;
            }

            Directory.CreateDirectory(runtimeDir);
            var tmpPath = exePath + ".tmp";
            using (var resStream = asm.GetManifestResourceStream(resName))
            using (var gz = new GZipStream(resStream, CompressionMode.Decompress))
            using (var outFile = File.Create(tmpPath))
            {
                gz.CopyTo(outFile);
            }
            if (File.Exists(exePath)) File.Delete(exePath);
            File.Move(tmpPath, exePath);
            return exePath;
        }

        private bool IsServerRunning()
        {
            var proc = _serverProc;
            if (proc == null) return false;
            try { return !proc.HasExited; } catch { return false; }
        }

        private void StartServer()
        {
            if (IsServerRunning()) return;
            if (string.IsNullOrEmpty(_serverExePath) || !File.Exists(_serverExePath))
            {
                AppendLog("[Panel] Server binary missing.");
                return;
            }

            int port = (int)_portInput.Value;
            NativeJob.EnsureInitialized();

            var psi = new ProcessStartInfo
            {
                FileName = _serverExePath,
                WorkingDirectory = _appDir,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8
            };
            psi.EnvironmentVariables["OPENHR_PORT"] = port.ToString();
            psi.EnvironmentVariables["OPENHR_DATA_DIR"] = _dataDir;

            try
            {
                var proc = new Process { StartInfo = psi, EnableRaisingEvents = true };
                proc.OutputDataReceived += (s, e) => { if (e.Data != null) AppendLog(e.Data); };
                proc.ErrorDataReceived += (s, e) => { if (e.Data != null) AppendLog("[ERR] " + e.Data); };
                proc.Exited += (s, e) =>
                {
                    int? exitCode = null;
                    try { exitCode = proc.ExitCode; } catch { }
                    if (!IsDisposed && IsHandleCreated)
                    {
                        try
                        {
                            BeginInvoke((Action)(() =>
                            {
                                if (IsDisposed) return;
                                if (_serverProc == proc)
                                {
                                    _serverProc = null;
                                    _startedAt = null;
                                }
                                AppendLog(exitCode.HasValue
                                    ? "[Panel] Server process stopped (exit code " + exitCode.Value + ")."
                                    : "[Panel] Server process stopped.");
                                UpdateUiState();
                            }));
                        }
                        catch { }
                    }
                };
                proc.Start();
                NativeJob.Attach(proc);
                proc.BeginOutputReadLine();
                proc.BeginErrorReadLine();
                _serverProc = proc;
                _startedAt = DateTime.Now;
                UpdateUiState();
            }
            catch (Exception ex)
            {
                AppendLog("[Panel] Failed to start server: " + ex.Message);
            }
        }

        private void StopServer()
        {
            var proc = _serverProc;
            _serverProc = null;
            _startedAt = null;
            if (proc == null)
            {
                UpdateUiState();
                return;
            }
            try
            {
                proc.EnableRaisingEvents = false;
                if (!proc.HasExited)
                {
                    proc.Kill();
                    proc.WaitForExit(3000);
                }
                AppendLog("[Panel] Server stopped.");
            }
            catch { }
            finally
            {
                try { proc.Dispose(); } catch { }
                UpdateUiState();
            }
        }

        private void OpenBrowser()
        {
            var url = "http://localhost:" + (int)_portInput.Value;
            try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { }
        }

        private string GetLanUrl()
        {
            int port = (int)_portInput.Value;
            try
            {
                foreach (var ni in NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (ni.OperationalStatus != OperationalStatus.Up) continue;
                    var name = ni.Name.ToLowerInvariant();
                    if (name.Contains("vethernet") || name.Contains("wsl") || name.Contains("loopback") || name.Contains("virtual")) continue;
                    foreach (var ua in ni.GetIPProperties().UnicastAddresses)
                    {
                        if (ua.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(ua.Address))
                        {
                            var ip = ua.Address.ToString();
                            if (!ip.StartsWith("169.254.")) return "http://" + ip + ":" + port;
                        }
                    }
                }
            }
            catch { }
            return "http://localhost:" + port;
        }

        private int LoadSavedPort()
        {
            try
            {
                var cfgPath = Path.Combine(_dataDir, "config.json");
                if (File.Exists(cfgPath))
                {
                    var text = File.ReadAllText(cfgPath);
                    var idx = text.IndexOf("\"port\"", StringComparison.OrdinalIgnoreCase);
                    if (idx >= 0)
                    {
                        var colon = text.IndexOf(':', idx);
                        if (colon > 0)
                        {
                            var sb = new StringBuilder();
                            for (int i = colon + 1; i < text.Length; i++)
                            {
                                if (char.IsDigit(text[i])) sb.Append(text[i]);
                                else if (sb.Length > 0) break;
                            }
                            int p;
                            if (int.TryParse(sb.ToString(), out p) && p >= 1024 && p <= 65535) return p;
                        }
                    }
                }
            }
            catch { }
            return 8787;
        }

        private bool IsStartupEnabled()
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(StartupRegPath, false))
                {
                    return key != null && key.GetValue(StartupRegName) != null;
                }
            }
            catch { return false; }
        }

        private void SetStartupEnabled(bool enable)
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(StartupRegPath, true))
                {
                    if (key == null) return;
                    if (enable)
                        key.SetValue(StartupRegName, "\"" + Assembly.GetExecutingAssembly().Location + "\"");
                    else
                        key.DeleteValue(StartupRegName, false);
                }
            }
            catch (Exception ex)
            {
                AppendLog("[Panel] Could not update Windows startup setting: " + ex.Message);
            }
        }

        private void UpdateUiState()
        {
            bool running = IsServerRunning();
            _statusBadge.Text = running ? "RUNNING" : "STOPPED";
            _statusBadge.BackColor = running ? Color.FromArgb(16, 185, 129) : Color.FromArgb(100, 116, 139);
            _btnStart.Enabled = !running;
            _btnStop.Enabled = running;
            _btnRestart.Enabled = running;
            _btnBrowser.Enabled = running;
            _portInput.Enabled = !running;
            _urlLabel.Text = "Local: http://localhost:" + (int)_portInput.Value + "  |  LAN: " + GetLanUrl();
            _trayIcon.Text = running ? "openHR Server (Running)" : "openHR Server (Stopped)";
            UpdateUptime();
        }

        private void UpdateUptime()
        {
            if (_startedAt.HasValue && IsServerRunning())
            {
                var span = DateTime.Now - _startedAt.Value;
                _uptimeLabel.Text = string.Format("Uptime: {0:D2}:{1:D2}:{2:D2}", (int)span.TotalHours, span.Minutes, span.Seconds);
            }
            else
            {
                _uptimeLabel.Text = "Uptime: --";
            }
        }

        private void AppendLog(string line)
        {
            if (IsDisposed) return;
            if (InvokeRequired)
            {
                try { BeginInvoke((Action<string>)AppendLog, line); } catch { }
                return;
            }
            var stamped = DateTime.Now.ToString("HH:mm:ss") + " " + line + Environment.NewLine;
            if (_logBox.TextLength > 60000)
            {
                _logBox.Text = _logBox.Text.Substring(_logBox.TextLength - 30000);
            }
            _logBox.AppendText(stamped);
        }

        private void RestoreFromTray()
        {
            Show();
            WindowState = FormWindowState.Normal;
            Activate();
        }

        private void ExitApplication()
        {
            _exiting = true;
            StopServer();
            _trayIcon.Visible = false;
            _trayIcon.Dispose();
            Application.Exit();
        }
    }

    internal static class Program
    {
        [STAThread]
        static void Main()
        {
            bool createdNew;
            using (var mutex = new Mutex(true, "openHR_Server_ControlPanel_SingleInstance", out createdNew))
            {
                if (!createdNew)
                {
                    MessageBox.Show("openHR Server Control Panel is already running (check your system tray).", "openHR Server", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    return;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new MainForm());
            }
        }
    }
}
