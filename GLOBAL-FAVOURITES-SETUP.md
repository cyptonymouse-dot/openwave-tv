# OpenWave TV — Global Favourites

**My Favourites** stays in the current browser unless the viewer explicitly saves public channel IDs to a private account. **Global Favourites** is a public list. Only signed-in accounts listed in `public.openwave_admins` can publish, edit or remove entries.

The hosted project has an administrator. The instructions below cover recovery and new deployments. Keep account identifiers and passwords out of this repository.

## Recover an administrator password

1. Open **Sign in** and select **Forgot password?** Enter the email used for the OpenWave TV app account.
2. Open the most recent recovery email once. Check that the reset page shows your account, set a new password and return to the player. Never forward a recovery link.
3. Choose **Sign in** and sign in with the new password. Resetting a password preserves membership and does not publish any private favourites.

For GitHub Pages, use `https://cyptonymouse-dot.github.io/openwave-tv/` as the Supabase Auth Site URL and allow the exact redirect `https://cyptonymouse-dot.github.io/openwave-tv/reset-password.html`. Use the default Supabase confirmation URL in the recovery template. The standalone page handles implicit email recovery. It discards the fragment, validates the session with Auth and never writes a recovery token to local storage. If moving to another project, also change the allowed Supabase origin in the reset page's Content Security Policy.

If a link is already used or expired, request a new email. If Supabase rate-limits requests, wait before retrying.

## Configure a new deployment

1. Create a Supabase project at https://supabase.com/dashboard
2. In the **SQL Editor**, run `supabase/openwave-global-favourites.sql`, then run `supabase/openwave-private-favourites-and-suggestions.sql` once.
3. In **Authentication → Users**, create or invite your administrator email (and set a secure password). Consider disabling public sign-ups under the authentication settings.
4. Copy that user's **UUID** from Authentication → Users.
5. Run the following in the SQL Editor.
   `insert into public.openwave_admins (user_id) values ('YOUR_AUTH_USER_UUID');`
6. In Supabase **Project Settings → API**, copy the **Project URL** and the **publishable (or legacy anon) key**. Never use a secret/service_role key.
7. Edit `cloud-config.js` in this GitHub repository.
   ```javascript
   window.OPENWAVE_CLOUD = Object.freeze({
     url: 'https://YOUR_PROJECT.supabase.co',
     anonKey: 'YOUR_PUBLIC_PUBLISHABLE_OR_ANON_KEY'
   });
   ```
8. Let GitHub Pages deploy and refresh the page. Select **Sign in**. Sign in with your administrator email/password.
9. Play a public channel until verified, then choose **Publish globally** below its name and confirm the link. Visitors can then find it in **Global Favourites**.

## Security and behaviour

- Supabase Row Level Security restricts changes to the public channel list to approved admin UUIDs stored in `public.openwave_admins`.
- Public visitors have read-only access to `public.openwave_global_channels`.
- A local favourite never gets published automatically.
- The browser stores the account session. OpenWave TV does not store the password.
- The player reads the public list on load and when visitors choose **Global Favourites**.
- `cloud-config.js` contains **public browser credentials only**. Keep database passwords and service role keys out of the repository.
- The app is static and hosted via GitHub Pages. Supabase is responsible for authentication and shared data.
- Stream licensing, regional restrictions and playback compatibility remain the broadcaster's responsibility.
- Review the categories and stream URLs before publishing to everyone.

## Optional private sync and submissions

- Existing OpenWave accounts can add public channel IDs to their own private copy, merge from that copy and clear it. The owner comes from the signed-in session. Administrators have no extra access to other viewers’ private stars.
- The app keeps private URLs, playlists, viewing history and Kids mode PINs on the device. Signed-in viewers can send an individual channel ID for review. Only administrators can read or dismiss the queue. The app does not grant administrator rights to a viewer.
- Open **Admin → Submissions** and check the source. Publication requires a matching verified link from the last 24 hours and an explicit confirmation. Local replacements require a separate confirmation to update the public record.

## Suggested verification

1. In a normal tab, sign in as admin and publish one authorized, publicly available test channel.
2. In an incognito tab (not signed in), confirm the new Global Favourites channel appears and you cannot publish or remove it.
3. In a different browser, confirm personal favourites remain independent until you explicitly merge them.
4. Sign out, then verify editing is no longer available.
5. Confirm an non-admin cannot insert, update or delete global channel rows, including by calling the API directly.

If credentials are not configured, the app displays a setup message instead of silently failing.

