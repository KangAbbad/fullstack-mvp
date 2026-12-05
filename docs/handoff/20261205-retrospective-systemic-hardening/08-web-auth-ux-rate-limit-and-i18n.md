# Task 08: Web Auth Client, `429` Rate-Limit UX, Callback Error Banners, Opt-In Google OAuth, & Bilingual Auth Pages

- **Wave**: 2
- **Depends On**: Task 02
- **Status**: Todo

## Objective

Backport and improve the `429` rate-limit classification discovered in `babehwash-laundry-beta`, fix silent callback `?error=...` drops and `400` credential misclassification on signup/reset, hide the Google OAuth button unless enabled by the server, localize all auth routes (`id`/`en`), and strengthen `e2e/auth-smoke.spec.ts`.

## Context & Constraints

- In `babehwash-laundry-beta` session `bca30148`, Supabase Free Tier rate limits (`429`) fell through to generic login failure copy; `requestPasswordReset` also swallowed `429` silently.
- Decision #3 requires hiding the "Lanjutkan dengan Google" / "Continue with Google" button by default unless `oauthGoogleEnabled` is true from `/api/auth/session`.
- Decision #5 requires bilingual `id`/`en` copy controlled by `VITE_APP_LOCALE`.

## Owned Files

Only create or modify files listed here to keep parallel execution conflict-free:

- `template/apps/web/src/lib/login.ts`
- `template/apps/web/src/lib/login.test.ts`
- `template/apps/web/src/lib/auth-client.ts`
- `template/apps/web/src/lib/auth-client.test.ts`
- `template/apps/web/src/routes/login.tsx`
- `template/apps/web/src/routes/signup.tsx`
- `template/apps/web/src/routes/forgot-password.tsx`
- `template/apps/web/src/routes/reset-password.tsx`
- `template/apps/web/src/vite-env.d.ts`
- `template/e2e/auth-smoke.spec.ts`

## Implementation Steps

1. Update `template/apps/web/src/lib/login.ts` and `login.test.ts`:
   - Add `'rateLimit'` and `'validation'` failure kinds with bilingual copy sourced from `@starter/shared` (`getMessages(resolveLocale(import.meta.env.VITE_APP_LOCALE))`).
   - Map `429` and Supabase rate-limit error codes (`over_email_send_rate_limit`, `over_request_rate_limit`, `rate_limited`) to `'rateLimit'`.
2. Update `template/apps/web/src/lib/auth-client.ts` and `auth-client.test.ts`:
   - Pass context (`'login' | 'signup' | 'reset'`) to `authErrorKind` so HTTP `400` on signup or password reset maps to `'validation'` or payload error rather than wrong login credentials.
   - Ensure `requestPasswordReset` throws `LoginError('rateLimit')` on HTTP `429` instead of returning fake success.
   - Parse `oauthGoogleEnabled` from `/api/auth/session` and expose it to `login.tsx`.
3. Update `template/apps/web/src/routes/login.tsx`, `signup.tsx`, `forgot-password.tsx`, and `reset-password.tsx`:
   - Extend `validateSearch` in `login.tsx` to preserve `error` (`rate_limited`, `config`, `pkce_missing`, `oauth_failed`, `otp_expired`) and render a clear alert banner.
   - Render the Google OAuth button in `login.tsx` only when `oauthGoogleEnabled === true`.
   - Localize all headings, labels, placeholders, and validation copy using `VITE_APP_LOCALE` (`id` / `en`).
4. Update `template/apps/web/src/vite-env.d.ts` (`VITE_APP_LOCALE`) and `template/e2e/auth-smoke.spec.ts` to assert zero `VITE_SUPABASE_` leakage, hidden Google button by default, and `?error=rate_limited` banner rendering.

## Acceptance Criteria

- [ ] `429` on login, signup, and forgot-password surfaces rate-limit copy in active locale (`id` or `en`).
- [ ] `/login?error=...` renders visible error alerts for `rate_limited`, `config`, `pkce_missing`, `oauth_failed`, and `otp_expired`.
- [ ] Google OAuth button is hidden by default when `oauthGoogleEnabled` is false.
- [ ] `login.test.ts` and `auth-client.test.ts` pass all cases.

## Verification

```bash
bun --cwd template/apps/web run test
bun --cwd template run typecheck
```
