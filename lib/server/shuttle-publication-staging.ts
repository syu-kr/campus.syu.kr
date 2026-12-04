export function isShuttleStagingProject(project: string | undefined): project is string {
  return typeof project === "string" && /^syu-shuttle-staging-[a-z0-9](?:[a-z0-9-]{0,8}[a-z0-9])?$/.test(project);
}
