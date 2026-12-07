// Announcer reaction mod (Madden 27 / College Football 27): step 2 load probe.
//
// Proves that native code can run inside the game (offline, with mods) and
// records the facts needed for step 3. It is strictly read-only: no hooks, no
// writes to game memory, no calls into game code. It writes probe.log beside
// this DLL, then a heartbeat every minute for ten minutes so a crash or an
// early unload is visible, then stops.
//
// Build (Linux/WSL): ./build-native.sh   (MinGW-w64, statically linked)

#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <psapi.h>

#include <cstdarg>
#include <cstdio>
#include <cwchar>

namespace {

HMODULE g_self = nullptr;
wchar_t g_logPath[MAX_PATH * 2] = L"";

void writeLine(const char* text) {
    HANDLE file = CreateFileW(g_logPath, FILE_APPEND_DATA, FILE_SHARE_READ, nullptr, OPEN_ALWAYS,
                              FILE_ATTRIBUTE_NORMAL, nullptr);
    if (file == INVALID_HANDLE_VALUE) return;
    SYSTEMTIME now;
    GetLocalTime(&now);
    char line[2048];
    int length = std::snprintf(line, sizeof line, "%04u-%02u-%02u %02u:%02u:%02u | %s\r\n", now.wYear,
                               now.wMonth, now.wDay, now.wHour, now.wMinute, now.wSecond, text);
    if (length > 0) {
        DWORD written = 0;
        WriteFile(file, line, static_cast<DWORD>(length < (int)sizeof line ? length : sizeof line - 1),
                  &written, nullptr);
    }
    CloseHandle(file);
}

void writeFormat(const char* format, ...) {
    char text[1800];
    va_list args;
    va_start(args, format);
    std::vsnprintf(text, sizeof text, format, args);
    va_end(args);
    writeLine(text);
}

// Reads the main module's PE header defensively: a protected game image may
// not look like an ordinary executable, so every field is range-checked.
void describeImage(HMODULE image) {
    MODULEINFO info{};
    if (!GetModuleInformation(GetCurrentProcess(), image, &info, sizeof info)) {
        writeFormat("Main module information unavailable (error %lu).", GetLastError());
        return;
    }
    writeFormat("Main module base 0x%llx, mapped size 0x%lx (%lu MB).",
                static_cast<unsigned long long>(reinterpret_cast<uintptr_t>(info.lpBaseOfDll)),
                info.SizeOfImage, info.SizeOfImage / (1024 * 1024));

    auto base = reinterpret_cast<const unsigned char*>(info.lpBaseOfDll);
    auto dos = reinterpret_cast<const IMAGE_DOS_HEADER*>(base);
    if (dos->e_magic != IMAGE_DOS_SIGNATURE || dos->e_lfanew <= 0 ||
        static_cast<DWORD>(dos->e_lfanew) > info.SizeOfImage - sizeof(IMAGE_NT_HEADERS64)) {
        writeLine("PE header not in the usual form; skipping header details.");
        return;
    }
    auto nt = reinterpret_cast<const IMAGE_NT_HEADERS64*>(base + dos->e_lfanew);
    if (nt->Signature != IMAGE_NT_SIGNATURE || nt->OptionalHeader.Magic != IMAGE_NT_OPTIONAL_HDR64_MAGIC) {
        writeLine("PE signature not in the usual form; skipping header details.");
        return;
    }
    writeFormat("PE timestamp 0x%08lx, image size 0x%lx, entry point RVA 0x%lx, %u sections.",
                nt->FileHeader.TimeDateStamp, nt->OptionalHeader.SizeOfImage,
                nt->OptionalHeader.AddressOfEntryPoint, nt->FileHeader.NumberOfSections);
}

void describeModules() {
    HMODULE modules[1024];
    DWORD needed = 0;
    if (!EnumProcessModulesEx(GetCurrentProcess(), modules, sizeof modules, &needed, LIST_MODULES_64BIT)) {
        writeFormat("Module list unavailable (error %lu).", GetLastError());
        return;
    }
    writeFormat("%lu modules loaded in the game process.", needed / sizeof(HMODULE));
}

DWORD WINAPI run(void*) {
    // Wait briefly so the probe never competes with the loader that started it.
    Sleep(500);

    wchar_t exe[MAX_PATH * 2] = L"";
    GetModuleFileNameW(nullptr, exe, MAX_PATH * 2);
    char exeUtf8[MAX_PATH * 4] = "";
    WideCharToMultiByte(CP_UTF8, 0, exe, -1, exeUtf8, sizeof exeUtf8, nullptr, nullptr);

    writeLine("==== Announcer probe started (read-only; no hooks) ====");
    writeFormat("Game executable: %s", exeUtf8);
    writeFormat("Process id %lu, probe thread %lu.", GetCurrentProcessId(), GetCurrentThreadId());
    describeImage(GetModuleHandleW(nullptr));
    describeModules();
    writeLine("Step 2 passed if you can read this: native code runs inside the game.");

    const ULONGLONG started = GetTickCount64();
    for (int minute = 1; minute <= 10; ++minute) {
        Sleep(60 * 1000);
        writeFormat("Heartbeat: still running after %llu s.", (GetTickCount64() - started) / 1000);
    }
    writeLine("Probe finished its ten-minute check and is now idle.");
    return 0;
}

}  // namespace

BOOL WINAPI DllMain(HINSTANCE instance, DWORD reason, LPVOID) {
    if (reason == DLL_PROCESS_ATTACH) {
        g_self = instance;
        DisableThreadLibraryCalls(instance);
        DWORD length = GetModuleFileNameW(instance, g_logPath, MAX_PATH * 2);
        wchar_t* slash = length ? std::wcsrchr(g_logPath, L'\\') : nullptr;
        if (!slash) return TRUE;  // No log location: stay loaded and do nothing.
        std::wcscpy(slash + 1, L"probe.log");
        // Only start a thread here; everything else waits outside the loader lock.
        HANDLE thread = CreateThread(nullptr, 0, run, nullptr, 0, nullptr);
        if (thread) CloseHandle(thread);
    }
    return TRUE;
}
