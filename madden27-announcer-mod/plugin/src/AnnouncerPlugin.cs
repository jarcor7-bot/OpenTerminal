// Announcer reaction mod for Madden 27 and College Football 27: Frosty-based
// mod manager plugin (Frosty Mod Manager or MMC), step 2 (load test).
//
// When the mod manager launches the game, this plugin waits for a supported
// game process and loads the read-only probe DLL into it. Nothing else yet.
//
// The launch pattern (ExecutionAction + LoadLibraryW in the game process) is the
// standard Frosty/MMC plugin shape, also seen in Ace's MMC plugins
// (https://github.com/ArtVsTheWorld/DynastyCOT). Those are read as a reference
// only; this file is written independently. The Frosty plugin API itself is
// what it is: any plugin must use ExecutionAction to be loaded.
//
// Written in C# 5 so the compiler built into Windows (.NET Framework 4) can build
// it: no string interpolation, no "?." and no expression-bodied members.

using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using Frosty.Core;
using Frosty.Core.Attributes;
using FrostySdk.Interfaces;

[assembly: AssemblyTitle("Announcer Reactions")]
[assembly: AssemblyDescription("Load test for the Madden 27 / College Football 27 announcer reaction mod (offline only)")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]
[assembly: PluginVersion("0.1.0-loadtest")]
[assembly: PluginAuthor("Announcer reaction mod")]
[assembly: PluginDisplayName("Announcer Reactions: Madden 27 / CFB 27 (load test)")]
[assembly: RegisterExecutionAction(typeof(MaddenAnnouncer.LaunchAction))]

namespace MaddenAnnouncer
{
    public sealed class LaunchAction : ExecutionAction
    {
        private static int started;

        public LaunchAction()
        {
            // Some launch paths skip the execution callbacks; plugin registration
            // still constructs this class. Never start inside Frosty Editor.
            using (var host = Process.GetCurrentProcess())
                if (host.ProcessName.IndexOf("ModManager", StringComparison.OrdinalIgnoreCase) >= 0) Start();
        }

        public override Action<ILogger, PluginManagerType, CancellationToken> PreLaunchAction
        {
            get { return (log, type, token) => Start(); }
        }

        public override Action<ILogger, PluginManagerType, CancellationToken> PostLaunchAction
        {
            get { return (log, type, token) => Start(); }
        }

        private static void Start()
        {
            if (Interlocked.CompareExchange(ref started, 1, 0) != 0) return;
            var thread = new Thread(Watcher.Run);
            thread.IsBackground = true;
            thread.Name = "Madden announcer launch watcher";
            thread.Start();
        }
    }

    internal static class Watcher
    {
        private const string FolderName = "MaddenAnnouncer";
        private const string NativeFile = "MaddenAnnouncerProbe.dll";
        private static readonly object logLock = new object();

        private static string PluginsFolder
        {
            get { return Path.GetDirectoryName(typeof(Watcher).Assembly.Location); }
        }

        internal static string DataFolder
        {
            get { return Path.Combine(PluginsFolder, FolderName); }
        }

        internal static void Note(string text)
        {
            try
            {
                lock (logLock)
                {
                    Directory.CreateDirectory(DataFolder);
                    string path = Path.Combine(DataFolder, "launcher.log");
                    if (File.Exists(path) && new FileInfo(path).Length > 1024 * 1024)
                    {
                        string old = path + ".1";
                        if (File.Exists(old)) File.Delete(old);
                        File.Move(path, old);
                    }
                    File.AppendAllText(path, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " | " + text + Environment.NewLine);
                }
            }
            catch (Exception)
            {
                // Logging must never stop the mod manager.
            }
        }

        internal static void Run()
        {
            try
            {
                var settings = Settings.Load(Path.Combine(DataFolder, "settings.ini"));
                if (!settings.Enabled)
                {
                    Note("Disabled in settings.ini (Enabled=false). Nothing will be loaded.");
                    return;
                }
                string native = Path.Combine(DataFolder, NativeFile);
                VerifyNative(native);
                Note("Watching for " + String.Join(".exe or ", settings.GameProcesses) + ".exe (offline use only). Probe: " + native);

                var attempted = new HashSet<string>();
                var clock = Stopwatch.StartNew();
                bool reportedMissing = false;
                while (true)
                {
                    var games = new List<Process>();
                    foreach (string name in settings.GameProcesses) games.AddRange(Process.GetProcessesByName(name));
                    if (games.Count == 0 && !reportedMissing && clock.Elapsed.TotalSeconds > 120)
                    {
                        reportedMissing = true;
                        Note("No supported game after 2 minutes. Running processes that look like a football game: " +
                             SimilarProcesses() + ". If your game uses another name, add it to GameProcess in settings.ini.");
                    }
                    foreach (var game in games)
                    {
                        using (game)
                        {
                            try { TryLoad(game, native, settings, attempted); }
                            catch (Exception error) { Note("Load check failed for PID " + game.Id + ": " + error.Message); }
                        }
                    }
                    Thread.Sleep(1000);
                }
            }
            catch (Exception error)
            {
                Note("Watcher stopped: " + error.Message);
            }
        }

        private static void TryLoad(Process game, string native, Settings settings, HashSet<string> attempted)
        {
            if (game.HasExited || game.MainWindowHandle == IntPtr.Zero) return;
            DateTime startTime = game.StartTime;
            if ((DateTime.Now - startTime).TotalSeconds < settings.MinimumGameAgeSeconds) return;
            string key = game.Id + ":" + startTime.ToUniversalTime().Ticks;
            if (!attempted.Add(key)) return;  // One attempt per game process, never a retry loop.

            string expected = game.ProcessName + ".exe";
            string image = Native.ImageName(game.Id);
            if (!String.Equals(Path.GetFileName(image), expected, StringComparison.OrdinalIgnoreCase))
            {
                Note("PID " + game.Id + " is " + image + ", not " + expected + "; not loading.");
                return;
            }
            Note("Game ready: PID " + game.Id + ", " + image + ". Loading probe.");
            long module = Native.LoadInto(game.Id, native);
            Note(module != 0
                ? "Probe loaded into PID " + game.Id + ". Check probe.log in this folder."
                : "LoadLibraryW returned 0 inside the game: the probe did not load. Check that the file is not blocked by antivirus.");
        }

        private static void VerifyNative(string path)
        {
            if (!File.Exists(path))
                throw new FileNotFoundException("Missing " + NativeFile + ". Copy the whole Plugins folder from the build output.", path);
            using (var input = File.OpenRead(path))
            using (var sha = SHA256.Create())
            {
                string actual = BitConverter.ToString(sha.ComputeHash(input)).Replace("-", "");
                if (!String.Equals(actual, BuildInfo.NativeSha256, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidDataException(NativeFile + " does not match this plugin build; rebuild or copy the matching files.");
            }
        }

        private static string SimilarProcesses()
        {
            var names = new SortedSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var process in Process.GetProcesses())
            {
                using (process)
                {
                    try
                    {
                        string name = process.ProcessName;
                        if (name.IndexOf("madden", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            name.IndexOf("nfl", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            name.IndexOf("college", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            name.IndexOf("cfb", StringComparison.OrdinalIgnoreCase) >= 0) names.Add(name);
                    }
                    catch (Exception) { }
                }
            }
            return names.Count == 0 ? "none" : String.Join(", ", names);
        }
    }

    internal sealed class Settings
    {
        public bool Enabled = true;
        public List<string> GameProcesses = new List<string> { "Madden27", "CollegeFB27" };
        public int MinimumGameAgeSeconds = 20;

        private const string Defaults =
            "; Announcer reaction mod settings (Madden 27 / College Football 27). Offline modes only.\r\n" +
            "Enabled=true\r\n" +
            "; Game process names, comma-separated, without .exe (check Task Manager > Details).\r\n" +
            "GameProcess=Madden27, CollegeFB27\r\n" +
            "; Wait this long after the game starts before loading (seconds, 10-300).\r\n" +
            "MinimumGameAgeSeconds=20\r\n";

        public static Settings Load(string path)
        {
            if (!File.Exists(path))
            {
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                File.WriteAllText(path, Defaults);
            }
            var result = new Settings();
            foreach (string raw in File.ReadAllLines(path))
            {
                string line = raw.Trim();
                if (line.Length == 0 || line.StartsWith(";") || line.StartsWith("#")) continue;
                int equals = line.IndexOf('=');
                if (equals <= 0) continue;
                string key = line.Substring(0, equals).Trim(), value = line.Substring(equals + 1).Trim();
                if (key.Equals("Enabled", StringComparison.OrdinalIgnoreCase))
                    result.Enabled = !value.Equals("false", StringComparison.OrdinalIgnoreCase) && value != "0";
                else if (key.Equals("GameProcess", StringComparison.OrdinalIgnoreCase))
                {
                    var names = new List<string>();
                    foreach (string part in value.Split(','))
                    {
                        string name = part.Trim();
                        if (name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) name = name.Substring(0, name.Length - 4);
                        if (name.Length > 0 && !names.Contains(name)) names.Add(name);
                    }
                    if (names.Count > 0) result.GameProcesses = names;
                }
                else if (key.Equals("MinimumGameAgeSeconds", StringComparison.OrdinalIgnoreCase))
                {
                    int seconds;
                    if (Int32.TryParse(value, out seconds)) result.MinimumGameAgeSeconds = Math.Max(10, Math.Min(300, seconds));
                }
            }
            return result;
        }
    }

    internal static class Native
    {
        private const uint ProcessRights = 0x0002 | 0x0008 | 0x0010 | 0x0020 | 0x1000; // create thread, vm op/read/write, query limited
        private const uint QueryLimited = 0x1000;
        private const uint CommitReserve = 0x1000 | 0x2000, ReadWrite = 0x04, Release = 0x8000;

        [DllImport("kernel32.dll", SetLastError = true)] private static extern IntPtr OpenProcess(uint rights, bool inherit, int pid);
        [DllImport("kernel32.dll", SetLastError = true)] private static extern bool CloseHandle(IntPtr handle);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool QueryFullProcessImageName(IntPtr process, int flags, StringBuilder name, ref int size);
        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] private static extern IntPtr GetModuleHandle(string name);
        [DllImport("kernel32.dll", CharSet = CharSet.Ansi, ExactSpelling = true, SetLastError = true)]
        private static extern IntPtr GetProcAddress(IntPtr module, string name);
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr VirtualAllocEx(IntPtr process, IntPtr address, UIntPtr size, uint type, uint protect);
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool VirtualFreeEx(IntPtr process, IntPtr address, UIntPtr size, uint type);
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern bool WriteProcessMemory(IntPtr process, IntPtr address, byte[] data, UIntPtr size, out UIntPtr written);
        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr CreateRemoteThread(IntPtr process, IntPtr attributes, UIntPtr stack, IntPtr start, IntPtr argument, uint flags, IntPtr id);
        [DllImport("kernel32.dll", SetLastError = true)] private static extern uint WaitForSingleObject(IntPtr handle, uint milliseconds);
        [DllImport("kernel32.dll", SetLastError = true)] private static extern bool GetExitCodeThread(IntPtr thread, out uint code);

        public static string ImageName(int pid)
        {
            IntPtr process = OpenProcess(QueryLimited, false, pid);
            if (process == IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot open the game to read its path");
            try
            {
                var name = new StringBuilder(32768);
                int size = name.Capacity;
                if (!QueryFullProcessImageName(process, 0, name, ref size)) throw new Win32Exception(Marshal.GetLastWin32Error());
                return name.ToString(0, size);
            }
            finally { CloseHandle(process); }
        }

        // Returns the low 32 bits of the module handle LoadLibraryW returned in
        // the game (0 means the load failed).
        public static long LoadInto(int pid, string dllPath)
        {
            IntPtr process = OpenProcess(ProcessRights, false, pid);
            if (process == IntPtr.Zero)
                throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot open the game process (is it running as administrator?)");
            IntPtr remote = IntPtr.Zero;
            try
            {
                // kernel32 is mapped at the same address in every process of a session.
                IntPtr loadLibrary = GetProcAddress(GetModuleHandle("kernel32.dll"), "LoadLibraryW");
                if (loadLibrary == IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error(), "LoadLibraryW not found");
                byte[] path = Encoding.Unicode.GetBytes(Path.GetFullPath(dllPath) + "\0");
                remote = VirtualAllocEx(process, IntPtr.Zero, new UIntPtr((uint)path.Length), CommitReserve, ReadWrite);
                if (remote == IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot reserve memory in the game");
                UIntPtr written;
                if (!WriteProcessMemory(process, remote, path, new UIntPtr((uint)path.Length), out written) || written.ToUInt64() != (ulong)path.Length)
                    throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot write the probe path into the game");
                IntPtr thread = CreateRemoteThread(process, IntPtr.Zero, UIntPtr.Zero, loadLibrary, remote, 0, IntPtr.Zero);
                if (thread == IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot start the load in the game");
                try
                {
                    if (WaitForSingleObject(thread, 15000) != 0)
                    {
                        remote = IntPtr.Zero;  // The game may still read the path: leave those few bytes allocated.
                        throw new TimeoutException("The game did not finish loading the probe within 15 s");
                    }
                    uint code;
                    if (!GetExitCodeThread(thread, out code)) throw new Win32Exception(Marshal.GetLastWin32Error());
                    return code;
                }
                finally { CloseHandle(thread); }
            }
            finally
            {
                if (remote != IntPtr.Zero) VirtualFreeEx(process, remote, UIntPtr.Zero, Release);
                CloseHandle(process);
            }
        }
    }
}
