// Prints 1 while another app is playing sound on any output device and 0 while it is not.
// Usage: mech-audio.exe <path of the app to ignore>. Exits when its input closes.
// Written for the C# 5 compiler that ships with Windows (see scripts/build-helper.js).
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

static class MechAudio
{
    const float Silence = 0.0005f;
    static readonly Dictionary<uint, bool> ours = new Dictionary<uint, bool>();
    static string ignore = "";

    static int Main(string[] args)
    {
        if (args.Length > 0) ignore = args[0];
        var input = new Thread(delegate ()
        {
            while (Console.In.ReadLine() != null) { }
            Environment.Exit(0);
        });
        input.IsBackground = true;
        input.Start();

        var devices = (IMMDeviceEnumerator)new MMDeviceEnumerator();
        int last = -1;
        int failures = 0;
        for (int tick = 0; ; tick++)
        {
            // Process ids get reused, so forget what is known about them now and then.
            if (tick % 120 == 0) ours.Clear();
            try
            {
                int now = Playing(devices) ? 1 : 0;
                failures = 0;
                if (now != last)
                {
                    Console.WriteLine(now);
                    Console.Out.Flush();
                    last = now;
                }
            }
            catch (Exception error)
            {
                // Devices come and go while headsets connect; only give up if it keeps failing.
                if (++failures > 40)
                {
                    Console.Error.WriteLine(error.Message);
                    return 1;
                }
            }
            Thread.Sleep(250);
        }
    }

    static bool Playing(IMMDeviceEnumerator devices)
    {
        IMMDeviceCollection list;
        Check(devices.EnumAudioEndpoints(0 /* output */, 1 /* active */, out list));
        try
        {
            uint count;
            Check(list.GetCount(out count));
            for (uint i = 0; i < count; i++)
            {
                IMMDevice device;
                if (list.Item(i, out device) != 0) continue;
                try
                {
                    if (DevicePlaying(device)) return true;
                }
                finally { Marshal.ReleaseComObject(device); }
            }
            return false;
        }
        finally { Marshal.ReleaseComObject(list); }
    }

    static bool DevicePlaying(IMMDevice device)
    {
        Guid iid = typeof(IAudioSessionManager2).GUID;
        object found;
        if (device.Activate(ref iid, 23 /* all contexts */, IntPtr.Zero, out found) != 0) return false;
        var manager = (IAudioSessionManager2)found;
        try
        {
            IAudioSessionEnumerator sessions;
            if (manager.GetSessionEnumerator(out sessions) != 0) return false;
            try
            {
                int count;
                if (sessions.GetCount(out count) != 0) return false;
                for (int i = 0; i < count; i++)
                {
                    IAudioSessionControl2 session;
                    if (sessions.GetSession(i, out session) != 0) continue;
                    try
                    {
                        if (Audible(session)) return true;
                    }
                    finally { Marshal.ReleaseComObject(session); }
                }
                return false;
            }
            finally { Marshal.ReleaseComObject(sessions); }
        }
        finally { Marshal.ReleaseComObject(manager); }
    }

    static bool Audible(IAudioSessionControl2 session)
    {
        int state;
        if (session.GetState(out state) != 0 || state != 1 /* active */) return false;
        // Notification chimes and other Windows sounds do not count.
        if (session.IsSystemSoundsSession() == 0) return false;
        uint pid;
        if (session.GetProcessId(out pid) < 0 || IsOurs(pid)) return false;
        bool muted;
        float volume;
        var control = (ISimpleAudioVolume)session;
        if (control.GetMute(out muted) == 0 && muted) return false;
        if (control.GetMasterVolume(out volume) == 0 && volume <= 0) return false;
        float peak;
        return ((IAudioMeterInformation)session).GetPeakValue(out peak) == 0 && peak > Silence;
    }

    static bool IsOurs(uint pid)
    {
        bool known;
        if (ours.TryGetValue(pid, out known)) return known;
        bool match = false;
        IntPtr process = OpenProcess(0x1000 /* query limited information */, false, pid);
        if (process != IntPtr.Zero)
        {
            var path = new StringBuilder(1024);
            int size = path.Capacity;
            if (QueryFullProcessImageName(process, 0, path, ref size))
                match = string.Equals(path.ToString(), ignore, StringComparison.OrdinalIgnoreCase);
            CloseHandle(process);
        }
        ours[pid] = match;
        return match;
    }

    static void Check(int result)
    {
        if (result != 0) Marshal.ThrowExceptionForHR(result);
    }

    [DllImport("kernel32.dll")]
    static extern IntPtr OpenProcess(int access, bool inherit, uint pid);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    static extern bool QueryFullProcessImageName(IntPtr process, int flags, StringBuilder path, ref int size);

    [DllImport("kernel32.dll")]
    static extern bool CloseHandle(IntPtr handle);
}

// The parts of the Windows audio interfaces used above. Methods must stay in this order.
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumerator { }

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator
{
    [PreserveSig] int EnumAudioEndpoints(int flow, int states, out IMMDeviceCollection devices);
}

[ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceCollection
{
    [PreserveSig] int GetCount(out uint count);
    [PreserveSig] int Item(uint index, out IMMDevice device);
}

[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice
{
    [PreserveSig] int Activate(ref Guid iid, int context, IntPtr parameters, [MarshalAs(UnmanagedType.IUnknown)] out object result);
}

[ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionManager2
{
    [PreserveSig] int GetAudioSessionControl(IntPtr session, int flags, out IntPtr control);
    [PreserveSig] int GetSimpleAudioVolume(IntPtr session, int flags, out IntPtr volume);
    [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator sessions);
}

[ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionEnumerator
{
    [PreserveSig] int GetCount(out int count);
    [PreserveSig] int GetSession(int index, out IAudioSessionControl2 session);
}

[ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioSessionControl2
{
    [PreserveSig] int GetState(out int state);
    [PreserveSig] int GetDisplayName(out IntPtr name);
    [PreserveSig] int SetDisplayName(IntPtr name, IntPtr context);
    [PreserveSig] int GetIconPath(out IntPtr path);
    [PreserveSig] int SetIconPath(IntPtr path, IntPtr context);
    [PreserveSig] int GetGroupingParam(out Guid grouping);
    [PreserveSig] int SetGroupingParam(IntPtr grouping, IntPtr context);
    [PreserveSig] int RegisterAudioSessionNotification(IntPtr events);
    [PreserveSig] int UnregisterAudioSessionNotification(IntPtr events);
    [PreserveSig] int GetSessionIdentifier(out IntPtr id);
    [PreserveSig] int GetSessionInstanceIdentifier(out IntPtr id);
    [PreserveSig] int GetProcessId(out uint pid);
    [PreserveSig] int IsSystemSoundsSession();
}

[ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface ISimpleAudioVolume
{
    [PreserveSig] int SetMasterVolume(float level, IntPtr context);
    [PreserveSig] int GetMasterVolume(out float level);
    [PreserveSig] int SetMute(bool mute, IntPtr context);
    [PreserveSig] int GetMute(out bool mute);
}

[ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioMeterInformation
{
    [PreserveSig] int GetPeakValue(out float peak);
}
