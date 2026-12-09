# Research: email sign-in for friends without Google (2026-12-09)

## Supabase's built-in email (supabase.com/docs/guides/auth/auth-smtp, primary)
- The default SMTP server 'is not meant for production use'. **'Unless you configure a custom SMTP server for your project, Supabase Auth will refuse to deliver messages to addresses that are not part of the project's team.'**
- Rate limit: **2 messages per hour**, the same on every plan. After custom SMTP is set up in the Dashboard, the limit becomes 30/hour. (Set up through the Management API, it stays at 2/hour until `rate_limit_email_sent` is changed.)
- So email sign-in only reaches friends once a custom SMTP sender is configured. Any SMTP provider works. A Gmail account with an app password is the simplest for a small group (no domain needed).

## Codes vs. magic links (supabase.com/docs/guides/auth/auth-email-passwordless, primary)
- `signInWithOtp` sends a magic link by default. **The email template decides**: `{{ .ConfirmationURL }}` sends a link, `{{ .Token }}` sends a code.
- First-time users get the **Confirm sign up** template (sign-in creates the account), and returning users get **Magic link**. To always send a code, add `{{ .Token }}` to both.
- Magic links can be requested once every 60 seconds and expire after 1 hour.

## Decisions for Iron
- Sign-in offers Google **and** an emailed one-time code. A code typed into the app works inside the installed iPhone app; a magic link opens Safari, which is a different session.
- Keep the link in the email as a fallback. It works when someone opens the app in a browser.
- No passwords, so no leaked-password risk and nothing to reset.
- Invites still gate everything: `private.handle_new_user()` rejects any email not in `members`, whatever the provider.
- Owner setup (Supabase Dashboard): Authentication → Emails → SMTP settings (custom sender). Then add `{{ .Token }}` to the Magic link and Confirm sign up templates.
