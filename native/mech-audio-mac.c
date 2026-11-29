// Prints 1 while another app is playing sound and 0 while it is not.
// Usage: mech-audio <folder of the app to ignore>. Exits when its input closes.
// Needs the process list that Core Audio offers from macOS 14.2; on older systems
// it prints "unsupported". Only asks which apps are playing: it captures no audio.
#include <CoreAudio/CoreAudio.h>
#include <libproc.h>
#include <poll.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

// Spelled out so the helper also builds with older SDKs.
#define PROCESS_LIST 'prs#'
#define PROCESS_PID 'ppid'
#define PROCESS_RUNNING_OUTPUT 'piro'

static AudioObjectPropertyAddress address(AudioObjectPropertySelector selector) {
  AudioObjectPropertyAddress a = { selector, kAudioObjectPropertyScopeGlobal, 0 };
  return a;
}

static int read_number(AudioObjectID object, AudioObjectPropertySelector selector, UInt32 *value) {
  AudioObjectPropertyAddress a = address(selector);
  UInt32 size = sizeof(*value);
  return AudioObjectGetPropertyData(object, &a, 0, NULL, &size, value) == noErr;
}

static int ignored(pid_t pid, const char *folder) {
  char path[PROC_PIDPATHINFO_MAXSIZE];
  if (proc_pidpath(pid, path, sizeof(path)) <= 0) return 0;
  // Alert sounds do not count.
  if (strstr(path, "systemsoundserverd")) return 1;
  return folder[0] && strncmp(path, folder, strlen(folder)) == 0;
}

// 1 playing, 0 quiet.
static int playing(const char *folder) {
  AudioObjectPropertyAddress a = address(PROCESS_LIST);
  UInt32 size = 0;
  if (AudioObjectGetPropertyDataSize(kAudioObjectSystemObject, &a, 0, NULL, &size) != noErr || !size) return 0;
  AudioObjectID *list = malloc(size);
  if (!list) return 0;
  int found = 0;
  if (AudioObjectGetPropertyData(kAudioObjectSystemObject, &a, 0, NULL, &size, list) == noErr) {
    for (UInt32 i = 0; i < size / sizeof(AudioObjectID) && !found; i++) {
      UInt32 running = 0, pid = 0;
      if (!read_number(list[i], PROCESS_RUNNING_OUTPUT, &running) || !running) continue;
      if (!read_number(list[i], PROCESS_PID, &pid)) continue;
      if (!ignored((pid_t)pid, folder)) found = 1;
    }
  }
  free(list);
  return found;
}

int main(int argc, char **argv) {
  const char *folder = argc > 1 ? argv[1] : "";
  AudioObjectPropertyAddress a = address(PROCESS_LIST);
  setvbuf(stdout, NULL, _IOLBF, 0);
  if (!AudioObjectHasProperty(kAudioObjectSystemObject, &a)) {
    puts("unsupported");
    return 0;
  }
  int last = -1;
  for (;;) {
    int now = playing(folder);
    if (now != last) {
      printf("%d\n", now);
      last = now;
    }
    struct pollfd input = { STDIN_FILENO, POLLIN, 0 };
    if (poll(&input, 1, 300) > 0) {
      char buffer[64];
      if (read(STDIN_FILENO, buffer, sizeof(buffer)) <= 0) return 0;
    }
  }
}
