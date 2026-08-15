import "server-only";
import { ApiClientError, type AuthSession, type AuthUser, type LoginInput } from "./types";

/**
 * Stand-in for calls to the real API (see habitapp/api README: POST /api/auth/login,
 * GET /api/auth/me, POST /api/auth/refresh). Not wired to the backend yet — swapping
 * this file for real `fetch(process.env.API_URL + "/api/auth/...")` calls is the only
 * change needed once the backend is connected; every caller already speaks this contract.
 */

const FAKE_ADMIN: LoginInput = { email: "admin@habitapp.com", password: "habitapp123" };

const FAKE_USER: AuthUser = {
  id: "00000000-0000-0000-0000-000000000001",
  email: FAKE_ADMIN.email,
  person: {
    id: "00000000-0000-0000-0000-000000000002",
    firstName: "Leydi Carolina",
    lastName: "Martinez",
    email: FAKE_ADMIN.email,
    documentTypeId: "00000000-0000-0000-0000-000000000003",
    documentNumber: "3000111",
  },
};

function fakeSession(): AuthSession {
  return {
    accessToken: `fake-access-${Date.now()}`,
    refreshToken: `fake-refresh-${Date.now()}`,
    expiresAt: Math.floor(Date.now() / 1000) + 60 * 60,
    user: { id: FAKE_USER.id, email: FAKE_USER.email },
  };
}

export async function login(input: LoginInput): Promise<AuthSession> {
  if (input.email !== FAKE_ADMIN.email || input.password !== FAKE_ADMIN.password) {
    throw new ApiClientError("UNAUTHORIZED", "Invalid email or password");
  }
  return fakeSession();
}

export async function me(accessToken: string): Promise<AuthUser> {
  if (!accessToken) throw new ApiClientError("UNAUTHORIZED", "Invalid or expired token");
  return FAKE_USER;
}

export async function refresh(refreshToken: string): Promise<AuthSession> {
  if (!refreshToken) throw new ApiClientError("UNAUTHORIZED", "Invalid or expired refresh token");
  return fakeSession();
}
