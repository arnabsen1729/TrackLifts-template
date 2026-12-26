# TrackLifts

A training tracker built around your plan, instead of a generic one you have to fit into. You choose the days, the exercises, the goal and the end date. TrackLifts turns that into a daily plan on your phone, and your logs decide the next weight.

<img src="docs/screens.png" alt="Three phone screens: today's lift with the loaded barbell, the week-by-week plan, and the progress charts" width="820">

- **Any schedule:** one to seven sessions a week, with runs, mobility, rest days, deload weeks and holidays.
- **Weights that move with you:** hit the top of the rep range and the next session gets heavier. Miss a day and its main lifts move to the next similar session.
- **Yours to keep:** it works offline, installs to your home screen, and has no ads, no subscription and no account unless you add one.

## 1. Make your copy

Click **Use this template > Create a new repository** at the top of this page, and choose **Private**. Don't fork it, because forks of a public repository are always public.

## 2. Set your plan

Your whole plan is one file, [`public/my-plan.js`](public/my-plan.js). The one in here is an example.

**With Claude or another agent:** fill in the blanks in [`PROMPT.md`](PROMPT.md) and give it to an agent that can edit your repository, such as Claude Code. It asks what it needs, writes your plan and checks it. `PROMPT.md` also covers a normal chat with no access to your repository.

**By hand:** edit the file on GitHub or your computer. [`docs/plan.md`](docs/plan.md) explains every setting.

Either way, each deploy checks the plan first. If something is wrong, the deploy stops and its log says what to fix. On your computer, `npm run check` does the same.

## 3. Put it online

| | Simple | With Supabase |
| --- | --- | --- |
| Where logs live | On your phone only | On your phone and in your own database |
| If you lose the phone | Logs are gone, unless you exported a backup | Sign in and they come back |
| More than one device | No | Yes |
| Sign-in | None | Google, limited to your address |
| Guide | [Deploy to Vercel](docs/deploy.md) | Do the simple one, then [add Supabase](docs/supabase.md) |

**What others can see:** with either choice, anyone who has your site's address can open it and read your plan file, even if the repository is private. They can't see your logs. Leave anything private, such as health details, out of the plan.

## Run it on your computer

You need Node 22 or later, and Python 3 for the local server. There is nothing to install.

```
npm run check   # is my plan right?
npm test        # does the app still work?
npm run dev     # open http://localhost:5173
```

Add `?date=2027-01-06` to the local address to see any day of the plan. It keeps separate logs, so you can tap around freely.

## Get later improvements

Copy the new version's files over yours, except `public/my-plan.js` and `public/config.js`. An agent can do this for you.

## Licence

[MIT](LICENSE). The bundled fonts and Supabase library have their own licences in [`public/vendor`](public/vendor).

TrackLifts follows the plan you give it. It isn't medical advice, so check with a professional about pain, an injury or a health condition.
