// Checks for settings.ini parsing; run by compile-check.sh.
using System;
using System.IO;
using System.Reflection;
static class SettingsChecks {
    static int failures;
    static void Expect(bool ok, string what) { if (!ok) { failures++; Console.WriteLine("FAIL: " + what); } }
    static object Load(string text) {
        string dir = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString()), path = Path.Combine(dir, "settings.ini");
        if (text != null) { Directory.CreateDirectory(dir); File.WriteAllText(path, text); }
        var type = Assembly.Load("MaddenAnnouncer").GetType("MaddenAnnouncer.Settings");
        object s = type.GetMethod("Load").Invoke(null, new object[] { path });
        Expect(File.Exists(path), "settings file exists after load");
        Directory.Delete(dir, true);
        return s;
    }
    static T Get<T>(object s, string field) { return (T)s.GetType().GetField(field).GetValue(s); }
    static int Main() {
        var d = Load(null);
        Expect(Get<bool>(d, "Enabled") && string.Join(",", Get<System.Collections.Generic.List<string>>(d, "GameProcesses")) == "Madden27,CollegeFB27" && Get<int>(d, "MinimumGameAgeSeconds") == 20, "defaults written and read");
        var c = Load("Enabled=false\r\nGameProcess = Madden27_Trial.exe\r\n; comment\r\nMinimumGameAgeSeconds=5\r\n");
        Expect(!Get<bool>(c, "Enabled"), "Enabled=false");
        Expect(string.Join(",", Get<System.Collections.Generic.List<string>>(c, "GameProcesses")) == "Madden27_Trial", ".exe stripped, spaces trimmed");
        var two = Load("GameProcess=CollegeFB27.exe, Madden27 ,, CollegeFB27\r\n");
        Expect(string.Join(",", Get<System.Collections.Generic.List<string>>(two, "GameProcesses")) == "CollegeFB27,Madden27", "list parsed, blanks and repeats dropped");
        var empty = Load("GameProcess=\r\n");
        Expect(Get<System.Collections.Generic.List<string>>(empty, "GameProcesses").Count == 2, "empty value keeps both defaults");
        Expect(Get<int>(c, "MinimumGameAgeSeconds") == 10, "wait clamped to 10 s minimum");
        var bad = Load("garbage\r\nMinimumGameAgeSeconds=abc\r\n");
        Expect(Get<int>(bad, "MinimumGameAgeSeconds") == 20, "bad number keeps default");
        Console.WriteLine(failures == 0 ? "Settings checks passed." : failures + " settings check(s) failed.");
        return failures == 0 ? 0 : 1;
    }
}
