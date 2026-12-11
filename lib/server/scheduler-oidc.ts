import { OAuth2Client } from "google-auth-library";

const googleIdentity = new OAuth2Client();

export async function verifySchedulerOidc(
  request: Request,
  config: { audience: string; subject: string },
): Promise<boolean> {
  const token = request.headers.get("authorization")?.match(
    /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i,
  )?.[1];
  if (!token || !config.audience.trim() || !/^\d+$/.test(config.subject)) return false;

  try {
    const ticket = await googleIdentity.verifyIdToken({
      idToken: token,
      audience: config.audience,
      maxExpiry: 3660,
    });
    const payload = ticket.getPayload();
    return payload?.sub === config.subject && payload.exp * 1000 > Date.now();
  } catch {
    // Verification errors may contain the bearer token.
    return false;
  }
}
