# Add backup and sync with Supabase

[Deploy the app](deploy.md) first, because you need its address. You'll use a free Supabase project and a free Google Cloud project. Logs you already have on your phone upload when you sign in.

## 1. Create the database

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste [`supabase/setup.sql`](../supabase/setup.sql), and replace both copies of `YOUR_EMAIL@gmail.com` with your Google address in lower case. Do this in Supabase, not in the repository.
3. Run it. It creates one table that only your address can read or write.

## 2. Set up Google sign-in

1. In Supabase, open **Authentication > Providers > Google** and copy the callback URL.
2. Create a project in the [Google Auth Platform](https://console.cloud.google.com/auth/overview) and fill in the app name and email. Under **Audience**, choose **External** and add yourself as a test user.
3. Under **Clients**, create a client of type **Web application**. Paste the callback URL under **Authorized redirect URIs**, then create it.
4. Back in Supabase, turn Google on, paste the client ID and client secret, and save. The secret goes only here, never in the repository or a chat.
5. Under **Authentication > URL Configuration**, set **Site URL** to your app's address, such as `https://my-lifts.vercel.app`. Add the same address followed by `/**` to the redirect URLs.

## 3. Connect the app

1. In Supabase's project settings, find the project URL and the **publishable** key.
2. Put both in [`public/config.js`](../public/config.js) and commit. They are meant to be public. Never use the secret or service-role key.
3. When the deploy finishes, open the app from your home screen, tap **Update** if it asks, then **Settings > Sign in with Google**. Google may say the app isn't verified, which is normal for a private one.

Settings then says "Everything is synced".

## If something goes wrong

- **Sync failed, "row-level security":** the address in the SQL doesn't match the one you signed in with. In the SQL Editor, run `drop policy "only me" on public.records;`, then run the `create policy` part again with the right address.
- **Google shows a redirect error:** the redirect URI in Google must match Supabase's callback URL exactly.
- **You land on the wrong page after signing in:** check the Site URL and redirect URLs.
- **Sync stops after a break:** Supabase [pauses free projects](https://supabase.com/docs/guides/platform/free-project-pausing) after about a week of low activity. Logs stay on your phone. Resume the project in the Supabase dashboard and they sync again.
