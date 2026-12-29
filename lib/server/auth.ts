import "server-only";
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { safeMessage } from "@/lib/http-message";

const COOKIE = {
  access: "diagone_access",
  refresh: "diagone_refresh",
  originalAccess: "diagone_original_access",
  originalRefresh: "diagone_original_refresh",
} as const;

/** Expiry times are ISO strings from the API; they set the cookies' lifetimes when present. */
type TokenPair = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt?: string;
  refreshTokenExpiresAt?: string;
};
type RecordValue = Record<string, unknown>;
type UpstreamResult = { response: Response; body: unknown };

function asRecord(value: unknown): RecordValue {
  return typeof value === "object" && value !== null
    ? (value as RecordValue)
    : {};
}

function jsonResponse(body: unknown, status = 200) {
  if (status === 204) {
    return new NextResponse(null, {
      status,
      headers: { "Cache-Control": "no-store, private" },
    });
  }
  return NextResponse.json(body ?? null, {
    status,
    headers: { "Cache-Control": "no-store, private" },
  });
}

/**
 * The longest wait the API asked for. Each of its rate limits sends its own header: `Retry-After`
 * for the main one and `Retry-After-<name>` for the others, such as `Retry-After-ip` (W6).
 */
function retryAfterSeconds(headers: Headers): number | undefined {
  let longest: number | undefined;
  headers.forEach((value, key) => {
    if (key !== "retry-after" && !key.startsWith("retry-after-")) return;
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds > 0)
      longest = Math.max(longest ?? 0, Math.ceil(seconds));
  });
  return longest;
}

/** Pass an upstream failure on, with one Retry-After so a rate-limited user can be told when to try again. */
function upstreamError(result: UpstreamResult) {
  const response = jsonResponse(result.body, result.response.status);
  const wait = retryAfterSeconds(result.response.headers);
  if (wait) response.headers.set("Retry-After", String(wait));
  return response;
}

function errorResponse(message: string, status: number) {
  return jsonResponse({ success: false, data: null, message }, status);
}

/**
 * True for a request from this app's own pages. Browsers send Sec-Fetch-Site on every request:
 * anything but same-origin is refused. A request without Origin is allowed only when that header
 * is same-origin or absent (old browsers, server-side callers).
 */
function isSameOrigin(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site !== null && site !== "same-origin") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const requestUrl = new URL(request.url);
    const forwardedHost = request.headers
      .get("x-forwarded-host")
      ?.split(",")[0]
      .trim();
    const host =
      forwardedHost || request.headers.get("host") || requestUrl.host;
    const forwardedProtocol = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      .trim();
    const protocol = forwardedProtocol || requestUrl.protocol.slice(0, -1);
    return new URL(origin).origin === `${protocol}://${host}`;
  } catch {
    return false;
  }
}

function apiBaseUrl(): string | null {
  return process.env.API_BASE_URL?.replace(/\/+$/, "") || null;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    // Not JSON: a gateway or proxy page. Never pass its markup on to the browser.
    return { message: safeMessage(text, response.status) };
  }
}

/**
 * Every browser reaches the API through this server, so the API sees one IP for all users.
 * With the secret it shares with the API (its PROXY_SHARED_SECRET), this server reports the
 * browser's IP, which the API then uses for rate limits and audit. On Vercel, x-real-ip and
 * x-forwarded-for are set by Vercel itself, not by the browser.
 */
async function proxyHeaders(): Promise<Record<string, string>> {
  const secret = process.env.API_PROXY_SECRET;
  if (!secret) return {};
  let clientIp: string | undefined;
  try {
    const incoming = await headers();
    clientIp =
      incoming.get("x-real-ip")?.trim() ||
      incoming.get("x-forwarded-for")?.split(",")[0].trim() ||
      undefined;
  } catch {
    // Outside a request there is no browser to report.
  }
  return {
    "X-Diagone-Proxy-Secret": secret,
    ...(clientIp ? { "X-Diagone-Client-IP": clientIp } : {}),
  };
}

async function callApi(
  path: string,
  method: string,
  body?: unknown,
  accessToken?: string,
): Promise<UpstreamResult> {
  const baseUrl = apiBaseUrl();
  if (!baseUrl)
    throw new Error("API_BASE_URL is not configured on the Next.js server.");

  // A FormData body (a file upload) sets its own multipart header.
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    cache: "no-store",
    headers: {
      ...(body === undefined || isForm
        ? {}
        : { "Content-Type": "application/json" }),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(await proxyHeaders()),
    },
    ...(body === undefined
      ? {}
      : { body: isForm ? (body as FormData) : JSON.stringify(body) }),
  });
  // A file download is not JSON: keep its bytes as they are.
  if (
    response.ok &&
    response.status !== 204 &&
    !(response.headers.get("content-type") ?? "").includes("json")
  ) {
    return { response, body: await response.arrayBuffer() };
  }
  return { response, body: await readJson(response) };
}

function tokenPairFrom(body: unknown): TokenPair | null {
  const outer = asRecord(body);
  const data = asRecord(outer.data);
  const candidates = [
    data,
    asRecord(data.session),
    asRecord(outer.session),
    outer,
  ];
  for (const candidate of candidates) {
    const accessToken = candidate.accessToken ?? candidate.access_token;
    const refreshToken = candidate.refreshToken ?? candidate.refresh_token;
    if (typeof accessToken === "string" && typeof refreshToken === "string") {
      const accessTokenExpiresAt =
        typeof candidate.accessTokenExpiresAt === "string"
          ? candidate.accessTokenExpiresAt
          : undefined;
      const refreshTokenExpiresAt =
        typeof candidate.refreshTokenExpiresAt === "string"
          ? candidate.refreshTokenExpiresAt
          : undefined;
      return {
        accessToken,
        refreshToken,
        accessTokenExpiresAt,
        refreshTokenExpiresAt,
      };
    }
  }
  return null;
}

function cookieOptions(path = "/") {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path,
  };
}

/** Seconds until an ISO time, for a cookie's maxAge. Undefined (a session cookie) when unknown or past. */
function secondsUntil(iso: string | undefined): number | undefined {
  if (!iso) return undefined;
  const seconds = Math.floor((Date.parse(iso) - Date.now()) / 1000);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
}

function setCookie(
  response: NextResponse,
  name: string,
  value: string,
  path = "/",
  maxAge?: number,
) {
  response.cookies.set(name, value, {
    ...cookieOptions(path),
    ...(maxAge ? { maxAge } : {}),
  });
}

function clearCookie(response: NextResponse, name: string, path = "/") {
  response.cookies.set(name, "", { ...cookieOptions(path), maxAge: 0 });
}

/** Each cookie lives as long as its token, so an expired token is not sent at all (F-5). */
function setTokens(response: NextResponse, tokens: TokenPair) {
  setCookie(
    response,
    COOKIE.access,
    tokens.accessToken,
    "/",
    secondsUntil(tokens.accessTokenExpiresAt),
  );
  setCookie(
    response,
    COOKIE.refresh,
    tokens.refreshToken,
    "/",
    secondsUntil(tokens.refreshTokenExpiresAt),
  );
}

function clearAuthCookies(response: NextResponse) {
  clearCookie(response, COOKIE.access);
  clearCookie(response, COOKIE.refresh);
  clearCookie(response, COOKIE.originalAccess, "/api/auth");
  clearCookie(response, COOKIE.originalRefresh, "/api/auth");
}

/** The API answers REFRESH_RACE when another request rotated this refresh token a moment ago. */
const REFRESH_RACE = "RACE" as const;

/** Refresh failed for a reason that does not end the session: rate limit, API error or timeout. */
type RefreshUnavailable = { unavailable: UpstreamResult };

function errorCodeOf(body: unknown): string | undefined {
  const code = asRecord(asRecord(body).error).code;
  return typeof code === "string" ? code : undefined;
}

/**
 * Rotates the refresh token. Returns:
 * - the new pair;
 * - REFRESH_RACE when a parallel request already rotated it (the session is alive and the
 *   winner's response carries the newer cookie);
 * - `{ unavailable }` for a 429, a 5xx or another failure that says nothing about the session;
 * - null only when the API refused the token (400 or 401): the session is over.
 * Callers clear cookies only on null.
 */
async function refreshTokens(
  refreshToken: string,
): Promise<TokenPair | typeof REFRESH_RACE | RefreshUnavailable | null> {
  const result = await callApi("/auth/refresh", "POST", { refreshToken });
  if (result.response.ok) return tokenPairFrom(result.body);
  if (errorCodeOf(result.body) === "REFRESH_RACE") return REFRESH_RACE;
  if (result.response.status === 400 || result.response.status === 401)
    return null;
  return { unavailable: result };
}

function isUnavailable(value: unknown): value is RefreshUnavailable {
  return typeof value === "object" && value !== null && "unavailable" in value;
}

function raceResponse() {
  return jsonResponse(
    {
      success: false,
      data: null,
      message: "Your session was just refreshed. Try again.",
      error: { code: "REFRESH_RACE" },
    },
    401,
  );
}

/** The session may well be fine, so keep the cookies. A 429 is passed on with its wait time. */
function unavailableResponse(result: UpstreamResult) {
  if (result.response.status === 429) return upstreamError(result);
  return jsonResponse(
    {
      success: false,
      data: null,
      message: "Diagone can't be reached right now. Try again in a minute.",
      error: { code: "SERVICE_UNAVAILABLE" },
    },
    503,
  );
}

async function protectedCall(
  path: string,
  method: string,
  body: unknown,
  accessToken: string,
  refreshToken?: string,
): Promise<{
  result: UpstreamResult;
  tokens?: TokenPair;
  race?: boolean;
  unavailable?: UpstreamResult;
}> {
  let result = await callApi(path, method, body, accessToken);
  if (result.response.status !== 401 || !refreshToken) return { result };

  const tokens = await refreshTokens(refreshToken);
  if (tokens === REFRESH_RACE) return { result, race: true };
  if (isUnavailable(tokens)) return { result, unavailable: tokens.unavailable };
  if (!tokens) return { result };
  result = await callApi(path, method, body, tokens.accessToken);
  return { result, tokens };
}

function addSessionState(body: unknown, impersonating: boolean): unknown {
  const outer = asRecord(body);
  const data = asRecord(outer.data);
  if (!Object.keys(data).length) return body;
  return { ...outer, data: { ...data, isImpersonating: impersonating } };
}

async function login(request: Request) {
  const body = await request.json().catch(() => null);
  const credentials = asRecord(body);
  if (
    typeof credentials.email !== "string" ||
    typeof credentials.password !== "string"
  ) {
    return errorResponse("Email and password are required.", 400);
  }

  const result = await callApi("/auth/login", "POST", {
    email: credentials.email,
    password: credentials.password,
  });
  if (!result.response.ok) return upstreamError(result);

  const tokens = tokenPairFrom(result.body);
  if (!tokens)
    return errorResponse(
      "The hosted API did not return an access and refresh token.",
      502,
    );

  // The sign-in reply carries the profile, so no second call is needed (F-8). Tokens never reach the browser.
  const profile = asRecord(asRecord(result.body).data).profile;
  if (typeof profile !== "object" || profile === null)
    return errorResponse("The hosted API did not return a profile.", 502);
  const response = jsonResponse({
    success: true,
    data: { ...(profile as RecordValue), isImpersonating: false },
  });
  setTokens(response, tokens);
  return response;
}

async function currentUser() {
  const store = await cookies();
  let accessToken = store.get(COOKIE.access)?.value;
  let refreshToken = store.get(COOKIE.refresh)?.value;
  const originalAccess = store.get(COOKIE.originalAccess)?.value;
  const originalRefresh = store.get(COOKIE.originalRefresh)?.value;
  let tokens: TokenPair | undefined;

  if (!accessToken && refreshToken) {
    const refreshed = await refreshTokens(refreshToken);
    if (refreshed === REFRESH_RACE) return raceResponse();
    if (isUnavailable(refreshed))
      return unavailableResponse(refreshed.unavailable);
    if (refreshed) {
      tokens = refreshed;
      accessToken = refreshed.accessToken;
      refreshToken = refreshed.refreshToken;
    }
  }
  if (!accessToken) {
    const response = errorResponse("Unauthorized", 401);
    if (!originalAccess) clearAuthCookies(response);
    return response;
  }

  const activeCall = await protectedCall(
    "/auth/me",
    "GET",
    undefined,
    accessToken,
    refreshToken,
  );
  if (activeCall.race) return raceResponse();
  if (activeCall.unavailable)
    return unavailableResponse(activeCall.unavailable);
  let result = activeCall.result;
  tokens = activeCall.tokens ?? tokens;

  if (!result.response.ok && originalAccess) {
    const restored = await protectedCall(
      "/auth/me",
      "GET",
      undefined,
      originalAccess,
      originalRefresh,
    );
    result = restored.result;
    tokens =
      restored.tokens ??
      (originalRefresh
        ? { accessToken: originalAccess, refreshToken: originalRefresh }
        : undefined);
    if (result.response.ok) {
      const response = jsonResponse(addSessionState(result.body, false));
      setCookie(response, COOKIE.access, tokens?.accessToken ?? originalAccess);
      if (tokens?.refreshToken)
        setCookie(response, COOKIE.refresh, tokens.refreshToken);
      else clearCookie(response, COOKIE.refresh);
      clearCookie(response, COOKIE.originalAccess, "/api/auth");
      clearCookie(response, COOKIE.originalRefresh, "/api/auth");
      return response;
    }
  }

  if (!result.response.ok) {
    const response = jsonResponse(result.body, result.response.status);
    if (result.response.status === 401 && !originalAccess)
      clearAuthCookies(response);
    return response;
  }

  const impersonating = Boolean(originalAccess);
  const response = jsonResponse(addSessionState(result.body, impersonating));
  if (tokens) setTokens(response, tokens);
  return response;
}

async function explicitRefresh() {
  const store = await cookies();
  const refreshToken = store.get(COOKIE.refresh)?.value;
  if (!refreshToken)
    return errorResponse("Refresh token is not available.", 401);

  const tokens = await refreshTokens(refreshToken);
  if (tokens === REFRESH_RACE) return raceResponse();
  if (isUnavailable(tokens)) return unavailableResponse(tokens.unavailable);
  if (!tokens) {
    const response = errorResponse(
      "Your session has expired. Please sign in again.",
      401,
    );
    clearAuthCookies(response);
    return response;
  }

  const response = jsonResponse({ success: true, data: null });
  setTokens(response, tokens);
  return response;
}

/**
 * Ends this session in the API, then clears the cookies.
 * - Only a refresh cookie left (the access cookie expired): refresh first, so the API can still end
 *   the session (W5).
 * - A parallel request rotated the refresh token a moment ago: answer REFRESH_RACE and keep the
 *   cookies. The browser retries with the newer cookie, which the API can end (W4). With
 *   `force`, the browser's last try, the cookies are cleared anyway.
 * - The API is unreachable: the cookies are cleared, so this browser is signed out regardless.
 */
async function logout(request: Request) {
  const force = asRecord(await request.json().catch(() => null)).force === true;
  const store = await cookies();
  let accessToken = store.get(COOKIE.access)?.value;
  let refreshToken = store.get(COOKIE.refresh)?.value;
  try {
    if (!accessToken && refreshToken) {
      const refreshed = await refreshTokens(refreshToken);
      if (refreshed === REFRESH_RACE && !force) return raceResponse();
      if (
        refreshed &&
        refreshed !== REFRESH_RACE &&
        !isUnavailable(refreshed)
      ) {
        accessToken = refreshed.accessToken;
        refreshToken = refreshed.refreshToken;
      }
    }
    if (accessToken) {
      // Naming the refresh token ends this session only; other devices stay signed in.
      const { race } = await protectedCall(
        "/auth/logout",
        "POST",
        refreshToken ? { refreshToken } : undefined,
        accessToken,
        refreshToken,
      );
      if (race && !force) return raceResponse();
    }
  } catch {
    // Local logout must still complete if the hosted API is unavailable.
  }

  const response = jsonResponse({ success: true, data: null });
  clearAuthCookies(response);
  return response;
}

async function forwardPublicAction(path: string, request: Request) {
  const body = await request.json().catch(() => null);
  const result = await callApi(path, "POST", body);
  return upstreamError(result);
}

/**
 * Changing the password ends the old access token, so the API returns new tokens for this session.
 * They go into the cookies and never reach the browser's JavaScript. An impersonation session gets none.
 */
async function changePasswordAction(request: Request) {
  const body = await request.json().catch(() => null);
  const store = await cookies();
  const accessToken = store.get(COOKIE.access)?.value;
  const refreshToken = store.get(COOKIE.refresh)?.value;
  if (!accessToken) return errorResponse("Unauthorized", 401);

  const { result, tokens, race, unavailable } = await protectedCall(
    "/auth/change-password",
    "POST",
    body,
    accessToken,
    refreshToken,
  );
  if (race) return raceResponse();
  if (unavailable) return unavailableResponse(unavailable);
  if (!result.response.ok) {
    const response = jsonResponse(result.body, result.response.status);
    if (tokens) setTokens(response, tokens);
    // A wrong current password is a 400, so only a 401 ends the session.
    if (result.response.status === 401 && !store.get(COOKIE.originalAccess))
      clearAuthCookies(response);
    return response;
  }

  const issued = tokenPairFrom(result.body);
  const outer = asRecord(result.body);
  const response = jsonResponse({
    success: true,
    data: null,
    message: typeof outer.message === "string" ? outer.message : undefined,
  });
  const next = issued ?? tokens;
  if (next) setTokens(response, next);
  return response;
}

async function stopImpersonating() {
  const store = await cookies();
  const originalAccess = store.get(COOKIE.originalAccess)?.value;
  const originalRefresh = store.get(COOKIE.originalRefresh)?.value;
  if (!originalAccess)
    return errorResponse(
      "No administrator session is available to restore.",
      401,
    );

  const response = jsonResponse({ success: true, data: null });
  setCookie(response, COOKIE.access, originalAccess);
  if (originalRefresh) setCookie(response, COOKIE.refresh, originalRefresh);
  else clearCookie(response, COOKIE.refresh);
  clearCookie(response, COOKIE.originalAccess, "/api/auth");
  clearCookie(response, COOKIE.originalRefresh, "/api/auth");
  return response;
}

export async function handleAuthRequest(request: Request, segments: string[]) {
  if (request.method !== "GET" && !isSameOrigin(request))
    return errorResponse("Cross-origin request rejected.", 403);

  try {
    if (
      request.method === "POST" &&
      segments.length === 1 &&
      segments[0] === "logout"
    )
      return logout(request);
    if (
      request.method === "POST" &&
      segments.length === 1 &&
      segments[0] === "stop-impersonating"
    )
      return stopImpersonating();
    if (!apiBaseUrl())
      return errorResponse(
        "API_BASE_URL is not configured on the Next.js server.",
        503,
      );
    if (
      request.method === "GET" &&
      segments.length === 1 &&
      segments[0] === "me"
    )
      return currentUser();
    if (request.method !== "POST")
      return errorResponse("Method not allowed.", 405);

    if (segments.length === 1 && segments[0] === "login") return login(request);
    if (segments.length === 1 && segments[0] === "refresh")
      return explicitRefresh();
    if (segments.length === 1 && segments[0] === "forgot-password")
      return forwardPublicAction("/auth/forgot-password", request);
    if (segments.length === 1 && segments[0] === "reset-password")
      return forwardPublicAction("/auth/reset-password", request);
    if (segments.length === 1 && segments[0] === "change-password") {
      return changePasswordAction(request);
    }
    // "Act as a user" is switched off for the demo (Fix 3): /api/auth/impersonate/... answers 404
    // like any unknown address. "stop-impersonating" stays so a running session can end.
    return errorResponse("Not found.", 404);
  } catch {
    return errorResponse(
      "Authentication service is temporarily unavailable.",
      502,
    );
  }
}

/**
 * Data routes the browser may reach through /api/data/... Everything else is refused, so the proxy
 * cannot be used to call an admin route. Each entry is a method and a path pattern (no query string).
 */
const DATA_ROUTES: { method: string; pattern: RegExp }[] = [
  { method: "GET", pattern: /^reference$/ },
  { method: "GET", pattern: /^practices(\/[\w-]+)?$/ },
  // A clinic's own practice (Office): details, locations, contacts, documents, providers and patients.
  { method: "PATCH", pattern: /^practices\/[\w-]+$/ },
  {
    method: "POST",
    pattern: /^practices\/[\w-]+\/(locations|contacts|documents)$/,
  },
  {
    method: "GET",
    pattern: /^practices\/[\w-]+\/documents\/[\w-]+\/download$/,
  },
  // The company's practices (`practice:admin`, checked by the API): add one, its pricing and bundles.
  { method: "POST", pattern: /^practices$/ },
  { method: "PATCH", pattern: /^practices\/[\w-]+\/panel\/[\w-]+$/ },
  { method: "POST", pattern: /^practices\/[\w-]+\/bundles$/ },
  { method: "DELETE", pattern: /^practices\/[\w-]+\/bundles\/[\w-]+$/ },
  { method: "GET", pattern: /^providers$/ },
  { method: "POST", pattern: /^providers$/ },
  { method: "PATCH", pattern: /^patients\/[\w-]+$/ },
  { method: "GET", pattern: /^patients(\/[\w-]+)?$/ },
  { method: "POST", pattern: /^patients$/ },
  // Booking times; and the schedule screens: sessions (scoped by the API) and capacity (operations).
  {
    method: "GET",
    pattern:
      /^scheduling\/(suggestions|availability|no-free-time|calendar|capacity)$/,
  },
  { method: "GET", pattern: /^orders(\/[\w-]+)?$/ },
  { method: "POST", pattern: /^orders$/ },
  { method: "PATCH", pattern: /^orders\/[\w-]+$/ },
  { method: "POST", pattern: /^orders\/[\w-]+\/(submit|cancel)$/ },
  // Confirm and assign (operations): insurance, the patient call, technician, confirm and move.
  { method: "PUT", pattern: /^orders\/[\w-]+\/(insurance|call-confirmed)$/ },
  { method: "POST", pattern: /^orders\/[\w-]+\/(self-pay|confirm|move)$/ },
  { method: "GET", pattern: /^orders\/[\w-]+\/eligible-technicians$/ },
  { method: "GET", pattern: /^orders\/[\w-]+\/move-to-today$/ },
  { method: "POST", pattern: /^orders\/[\w-]+\/move-to-today$/ },
  // The patient's preparation sheet, for everyone who may see the order.
  { method: "GET", pattern: /^orders\/[\w-]+\/preparation-sheet$/ },
  { method: "POST", pattern: /^orders\/[\w-]+\/preparation-given$/ },
  // Order documents: attach, remove and open (clinic and operations).
  { method: "POST", pattern: /^orders\/[\w-]+\/documents$/ },
  { method: "DELETE", pattern: /^orders\/[\w-]+\/documents\/[\w-]+$/ },
  { method: "GET", pattern: /^orders\/[\w-]+\/documents\/[\w-]+\/download$/ },
  // Report (doctor): save the draft, sign, and send results back.
  { method: "PUT", pattern: /^orders\/[\w-]+\/report$/ },
  { method: "POST", pattern: /^orders\/[\w-]+\/report\/(finalize|send-back)$/ },
  // The AI summary draft: ask for one, and record that it was used (AI1 to AI9).
  {
    method: "POST",
    pattern: /^orders\/[\w-]+\/report\/summary-draft(\/used)?$/,
  },
  // Lab specialist signing (L1, L6).
  { method: "POST", pattern: /^orders\/[\w-]+\/report\/diagnoses$/ },
  { method: "PATCH", pattern: /^diagone-locations\/[\w-]+\/report-signer$/ },
  // Result upload (technician): start, no-show, history, signatures, outcomes, result files, submit.
  {
    method: "POST",
    pattern: /^orders\/[\w-]+\/(start|no-show|submit-results)$/,
  },
  {
    method: "PUT",
    pattern: /^orders\/[\w-]+\/(medical-history|testing-signatures)$/,
  },
  {
    method: "POST",
    pattern: /^orders\/[\w-]+\/tests\/[\w-]+\/(outcome|result-files)$/,
  },
  {
    method: "DELETE",
    pattern: /^orders\/[\w-]+\/tests\/[\w-]+\/result-files\/[\w-]+$/,
  },
  {
    method: "GET",
    pattern: /^orders\/[\w-]+\/tests\/[\w-]+\/result-files\/[\w-]+\/download$/,
  },
  // Company users (user:manage) and the activity log (audit:view). The API scopes both to the company.
  { method: "GET", pattern: /^users(\/[\w-]+)?$/ },
  { method: "POST", pattern: /^users$/ },
  { method: "PATCH", pattern: /^users\/[\w-]+$/ },
  { method: "POST", pattern: /^users\/[\w-]+\/resend-invitation$/ },
  { method: "GET", pattern: /^audit$/ },
  { method: "POST", pattern: /^audit\/refusals$/ },
  // Super admin (the API answers 404 to anyone else) and roles.
  { method: "GET", pattern: /^admin\/overview$/ },
  // Fax and Invoice switches (SA14).
  { method: "GET", pattern: /^admin\/features$/ },
  { method: "PATCH", pattern: /^admin\/features$/ },
  { method: "GET", pattern: /^admin\/companies(\/[\w-]+)?$/ },
  { method: "POST", pattern: /^admin\/companies$/ },
  { method: "PATCH", pattern: /^admin\/companies\/[\w-]+$/ },
  { method: "POST", pattern: /^admin\/companies\/[\w-]+\/owner\/invitation$/ },
  { method: "GET", pattern: /^admin\/companies\/[\w-]+\/logo$/ },
  { method: "PUT", pattern: /^admin\/companies\/[\w-]+\/logo$/ },
  { method: "DELETE", pattern: /^admin\/companies\/[\w-]+\/logo$/ },
  // The caller's own company profile (SA13): the API takes the company from the token, never the path.
  { method: "GET", pattern: /^company$/ },
  { method: "PATCH", pattern: /^company$/ },
  { method: "GET", pattern: /^company\/logo$/ },
  { method: "PUT", pattern: /^company\/logo$/ },
  { method: "DELETE", pattern: /^company\/logo$/ },
  // The owner's Settings tab: deadlines, closed days, time zones and their history.
  { method: "GET", pattern: /^company\/deadlines(\/history)?$/ },
  { method: "PUT", pattern: /^company\/deadlines$/ },
  {
    method: "PUT",
    pattern: /^company\/deadlines\/locations\/[\w-]+\/time-zone$/,
  },
  { method: "POST", pattern: /^company\/deadlines\/closed-days$/ },
  { method: "DELETE", pattern: /^company\/deadlines\/closed-days\/[\w-]+$/ },
  // The owner's dashboard figures (OP1): the API takes the company from the token.
  { method: "GET", pattern: /^company\/performance$/ },
  // The test builder (TB4): the caller's own company again.
  { method: "POST", pattern: /^company\/report-images$/ },
  { method: "GET", pattern: /^company\/report-images\/[\w-]+$/ },
  { method: "GET", pattern: /^company\/tests(\/[\w-]+)?$/ },
  {
    method: "POST",
    pattern: /^company\/tests(\/[\w-]+\/(publish|report-preview))?$/,
  },
  { method: "PATCH", pattern: /^company\/tests\/[\w-]+$/ },
  {
    method: "PUT",
    pattern: /^company\/tests\/[\w-]+\/(draft|availability)$/,
  },
  { method: "GET", pattern: /^company\/history-questions$/ },
  { method: "PUT", pattern: /^company\/history-questions\/draft$/ },
  { method: "POST", pattern: /^company\/history-questions\/publish$/ },
  { method: "GET", pattern: /^company\/report-settings$/ },
  { method: "PATCH", pattern: /^company\/report-settings$/ },
  { method: "GET", pattern: /^(admin\/companies\/[\w-]+\/)?roles(\/[\w-]+)?$/ },
  { method: "POST", pattern: /^(admin\/companies\/[\w-]+\/)?roles$/ },
  {
    method: "POST",
    pattern: /^(admin\/companies\/[\w-]+\/)?roles\/[\w-]+\/clone$/,
  },
  { method: "PATCH", pattern: /^(admin\/companies\/[\w-]+\/)?roles\/[\w-]+$/ },
  {
    method: "PUT",
    pattern: /^(admin\/companies\/[\w-]+\/)?roles\/[\w-]+\/permissions$/,
  },
  { method: "DELETE", pattern: /^(admin\/companies\/[\w-]+\/)?roles\/[\w-]+$/ },
  // The permission catalog is fixed in the API's code: it can be read, not changed.
  { method: "GET", pattern: /^permissions$/ },
];

/** A result upload is capped here so a large file gets a clear answer instead of a platform error. */
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/**
 * Passes one allowed data call to the API with the signed-in user's token. A refreshed token pair goes
 * into the cookies only. A request that loses a refresh race gets REFRESH_RACE, which the client retries.
 */
export async function handleDataRequest(request: Request, segments: string[]) {
  const method = request.method;
  if (method !== "GET" && !isSameOrigin(request))
    return errorResponse("Cross-origin request rejected.", 403);
  const path = segments.join("/");
  if (
    !DATA_ROUTES.some(
      (route) => route.method === method && route.pattern.test(path),
    )
  )
    return errorResponse("Not found.", 404);
  if (!apiBaseUrl())
    return errorResponse(
      "API_BASE_URL is not configured on the Next.js server.",
      503,
    );

  try {
    const store = await cookies();
    let accessToken = store.get(COOKIE.access)?.value;
    let refreshToken = store.get(COOKIE.refresh)?.value;
    let rotated: TokenPair | undefined;
    if (!accessToken && refreshToken) {
      const refreshed = await refreshTokens(refreshToken);
      if (refreshed === REFRESH_RACE) return raceResponse();
      if (isUnavailable(refreshed))
        return unavailableResponse(refreshed.unavailable);
      if (refreshed) {
        rotated = refreshed;
        accessToken = refreshed.accessToken;
        refreshToken = refreshed.refreshToken;
      }
    }
    if (!accessToken) return errorResponse("Unauthorized", 401);

    let body: unknown;
    if (method === "GET" || method === "DELETE") body = undefined;
    else if (
      (request.headers.get("content-type") ?? "").startsWith(
        "multipart/form-data",
      )
    ) {
      const form = await request.formData().catch(() => null);
      const file = form?.get("file");
      if (!form || !(file instanceof File))
        return errorResponse("Choose a file to upload.", 400);
      if (file.size > MAX_UPLOAD_BYTES)
        return errorResponse(
          "This file is larger than 4 MB. Choose a smaller PDF.",
          413,
        );
      body = form;
    } else body = await request.json().catch(() => undefined);
    const query = new URL(request.url).search;
    const { result, tokens, race, unavailable } = await protectedCall(
      `/${path}${query}`,
      method,
      body,
      accessToken,
      refreshToken,
    );
    if (race) return raceResponse();
    if (unavailable) return unavailableResponse(unavailable);
    let response: NextResponse;
    if (result.response.ok && result.body instanceof ArrayBuffer) {
      response = new NextResponse(result.body, {
        status: 200,
        headers: {
          "Content-Type":
            result.response.headers.get("content-type") ??
            "application/octet-stream",
          "Content-Disposition":
            result.response.headers.get("content-disposition") ?? "attachment",
          "Cache-Control": "no-store, private",
        },
      });
    } else
      response = result.response.ok
        ? jsonResponse(result.body, result.response.status)
        : upstreamError(result);
    const next = tokens ?? rotated;
    if (next) setTokens(response, next);
    return response;
  } catch {
    return errorResponse(
      "The service is temporarily unavailable. Try again.",
      502,
    );
  }
}
