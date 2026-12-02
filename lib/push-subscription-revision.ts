export function readPushSubscriptionRevision(value: unknown) {
  return typeof value === "string" &&
    /^\d{13}:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value)
    ? value
    : undefined;
}
