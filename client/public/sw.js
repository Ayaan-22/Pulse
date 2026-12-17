self.addEventListener("push", (e) => {
  let d = { title: "New message", body: "" };
  try {
    if (e.data) d = e.data.json();
  } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || "New message", {
    body: d.body || "",
    data: d.data || {},
    icon: "/pulse.svg",
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.conversationId
    ? "/?conv=" + e.notification.data.conversationId
    : "/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((c) => {
      if (c.length) return c[0].navigate(url).then(client => client?.focus());
      return self.clients.openWindow(url);
    })
  );
});
