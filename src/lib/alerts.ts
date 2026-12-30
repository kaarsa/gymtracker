/** Sound, vibration and notifications for the rest timer. */

let audio: AudioContext | null = null;

/** Phones only allow sound after a tap, so call this from the tap that starts the timer. */
export function unlockAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state !== "running") void audio.resume();
  } catch {
    audio = null; // Web Audio unavailable: the timer stays visual.
  }
}

export function playRestOver() {
  if (audio?.state === "running") {
    [0, 0.2, 0.4].forEach((offset, i) => {
      const at = audio!.currentTime + offset;
      const oscillator = audio!.createOscillator();
      const gain = audio!.createGain();
      oscillator.frequency.value = i === 2 ? 1175 : 880;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.4, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
      oscillator.connect(gain).connect(audio!.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.2);
    });
  }
  navigator.vibrate?.([200, 100, 200]);
}

export async function notifyRestOver() {
  if (document.visibilityState === "visible") return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const options: NotificationOptions = { body: "Time for your next set.", icon: "/icons/icon-192.png", tag: "rest-timer" };
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration) await registration.showNotification("Rest over", options);
  else new Notification("Rest over", options);
}
