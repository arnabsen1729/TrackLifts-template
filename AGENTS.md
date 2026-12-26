# TrackLifts, for agents

A static training app in `public/`: plain HTML, CSS and JavaScript, no packages, no build. `public/my-plan.js` holds one person's whole plan.

## Setting up or changing a plan

1. Read `docs/plan.md` for the settings and `public/exercises.js` for the exercise ids. If you can't open `docs/plan.md`, the comments in `my-plan.js` cover the basics.
2. Ask, in one message, only for what is missing and changes the plan: goal and date, start Monday, training days, session length, equipment, current lifts, injuries.
3. Edit `public/my-plan.js` only. Replace the example completely.
4. Run `npm run check` and fix everything it lists. If you can't run it, say so.
5. Show the week as a short table and get a yes before you commit.

### Making a good plan

- Fit the session length: about 10 minutes per main lift and 6 to 7 per smaller exercise.
- Put one to three main lifts in `keys`, first in the session. Put variety in `A` and `B`.
- Give sessions that train the same muscles the same `kind`, so missed main lifts have somewhere to go.
- Set `start` a little below what they can do now, with about 2 reps to spare. If you don't know, leave `start` out: the app asks them to find it. Never guess a weight.
- Only use equipment they have. Add missing exercises under `exercises`.
- Plan a deload about every fourth to sixth week.
- If they mention pain, an injury or a health condition, avoid what aggravates it, don't diagnose, and suggest they check with a professional.

### Privacy

The plan file is public to anyone with the site's address. Leave out health details, body measurements and full names, even if the person tells you them. Use a neutral note such as "Swap this if it's uncomfortable".

## Once someone is logging

- Keep `start` and existing exercise ids. Changing `start` moves the calendar, and logs under a removed id no longer show.
- Logs are stored by date in the browser and in Supabase, never in this repository.

## Changing the app itself

- `plan.js` works out the schedule, `store.js` saves and syncs, `app.js` draws the screens. A new file in `public/` must be added to `FILES` in `sw.js`, or it won't work offline.
- Run `npm test`. The tests use `test/sample-plan.js`, not the person's plan.
- Never put a Supabase secret or service-role key in the repository. `config.js` takes the publishable key only.
