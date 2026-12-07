import { getUser, googleIdToken, loginResponse, throttled, failed, canGoogle } from "../_lib.js";
// Sign in with Google without a popup: Google's page sends the browser back here with a form POST (credential, g_csrf_token).
// This is the one write that comes from another site, so it has its own checks instead of the same-origin rule:
//   - the form type only, and Google's double-submit token: the field must equal the cookie g_csrf_token of this site;
//   - then exactly the checks of /api/google: the ID token's signature, issuer, audience, expiry, verified email; only an
//     existing, enabled user with Google sign-in on; the Google account id must match the one remembered.
// The answer is always a redirect: to the site when signed in, to /login?g=<code> otherwise (no detail about accounts beyond
// what /api/google already tells the holder of a valid Google token).
export async function onRequestPost({ request, env }) {
  const origin = new URL(request.url).origin;
  const go = (path, cookie) => new Response(null, { status: 303, headers: { location: origin + path, "cache-control": "no-store", ...(cookie ? { "set-cookie": cookie } : {}) } });
  const ct = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (ct !== "application/x-www-form-urlencoded") return go("/login?g=err");
  const f = new URLSearchParams(await request.text());
  const field = f.get("g_csrf_token") || "";
  const cookie = ((request.headers.get("cookie") || "").match(/(?:^|;\s*)g_csrf_token=([A-Za-z0-9_-]{8,200})(?:;|$)/) || [])[1] || "";
  if (!field || field !== cookie) return go("/login?g=err");
  if (await throttled(env, request, "google")) return go("/login?g=many");
  const g = await googleIdToken(f.get("credential") || "");
  if (!g) { await failed(env, request, "google"); return go("/login?g=err"); }
  const u = await getUser(env, g.email);
  if (!u || u.disabled) return go("/login?g=notcreated");
  if (!canGoogle(u)) return go("/login?g=nogoogle");
  if (u.googleSub && u.googleSub !== g.sub) return go("/login?g=err");
  u.googleSub = g.sub;
  const res = await loginResponse(env, request, u, "google");
  return go(u.mustChange ? "/account" : "/", res.headers.get("set-cookie"));
}
