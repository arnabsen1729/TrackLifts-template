# Deploy to Vercel (simple)

Your logs stay on your phone. Nothing else is needed, and Vercel's free plan is enough for personal use.

1. Sign in to [Vercel](https://vercel.com) with GitHub.
2. Choose **Add New > Project**, find your copy of this repository, and click **Import**.
3. Leave the settings as they are and click **Deploy**.
4. Open the address on your phone and add it to your home screen: in Safari, **Share > Add to Home Screen**. In Chrome on Android, **menu > Add to Home screen**. Do this before you log anything, because the home screen app keeps its own data.

Every change to `main` deploys again. If the plan has a mistake, the deploy fails, the old version stays online, and the build log says what to fix. When a new version is ready, the app shows an **Update** button.

**Back up now and then:** in the app, **Settings > Export a backup file**. Removing the app or clearing its data deletes your logs. To back up automatically, [add Supabase](supabase.md).

**Another host:** any static host works. Run `npm run check && npm run build`, then publish the `public` folder at the root of a domain.
