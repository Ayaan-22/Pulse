import api, { errorMessage } from "../lib/api";

function decodeKey(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  return Uint8Array.from(
    atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/")),
    (character) => character.charCodeAt(0),
  );
}

export const pushNotificationService = {
  async enable(): Promise<string> {
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return "Notifications are unavailable in this browser.";
    try {
      const { data } = await api.get<{ publicKey: string }>(
        "/notifications/vapid-public-key",
      );
      if (!data.publicKey)
        return "Notifications are unavailable on this server.";
      const permission = await Notification.requestPermission();
      if (permission !== "granted")
        return "Notification permission was declined.";
      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const subscription =
        (await registration.pushManager.getSubscription()) ||
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: decodeKey(data.publicKey),
        }));
      await api.post("/notifications/subscribe", {
        subscription: subscription.toJSON(),
      });
      return "Notifications enabled for this browser.";
    } catch (error) {
      return errorMessage(error, "Could not enable notifications.");
    }
  },
};
