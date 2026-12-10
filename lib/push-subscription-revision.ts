export function readPushSubscriptionRevision(value: unknown) {
  return typeof value === "string" &&
    /^\d{13}:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value)
    ? value
    : undefined;
}

export function nextPushSubscriptionRevision(previous: string | null) {
  const lastTime = Number(readPushSubscriptionRevision(previous)?.slice(0, 13) ?? 0);
  const time = Math.max(lastTime + 1, Date.now()).toString().padStart(13, "0");
  return `${time}:${crypto.randomUUID()}`;
}
