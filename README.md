# Gym Tracker

A workout tracker that syncs between your desktop and phone. Built with **Next.js** (App Router), **TypeScript**, **Tailwind CSS** and **Supabase**. Install it to your home screen as a PWA.

## Features

- Log workouts live, with previous-best values, RPE and a rest timer
- Routines (templates) and custom exercises
- Dashboard charts: strength progression, weekly volume, muscle-group split
- Activity heatmap, personal records and body-weight trends
- Plate and 1RM calculators
- kg / lbs display, JSON and CSV export

## Requirements

- Node.js 20.9 or newer
- A free [Supabase](https://supabase.com) project

## Setup

### 1. Create the database

In Supabase, open **SQL Editor > New query**, paste all of [`supabase/schema.sql`](supabase/schema.sql) and run it. It is safe to run again later.

### 2. Connect the app

Copy `.env.example` to `.env.local` and fill in both values from **Project Settings > API Keys** and **Data API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

> Use the **publishable key only**. Never put a secret or `service_role` key here, because these values are sent to the browser.

### 3. Allow the sign-in links

In **Authentication > URL Configuration**:

- Set the **Site URL** to your app's address.
- Add these **Redirect URLs**:
  - `http://localhost:3000/auth/callback`
  - `https://your-domain/auth/callback`

### 4. Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000 and create an account.

**Tip:** go to **Settings > Seed demo history** to fill the charts with four weeks of sample data. You can remove it again from the same page.

> **Email limits:** Supabase's built-in email sender allows only a few messages per hour. For regular use, set up your own SMTP under **Authentication > Emails**.

## Use it on your phone and computer

The app is hosted on **Vercel**, so the same account and data work on every device. Log a set on your phone at the gym and see it on your computer at home.

Installing to a home screen and offline use require HTTPS, which Vercel provides automatically.

**Deploying:** import the GitHub repository into Vercel. Vercel redeploys whenever changes are pushed to `main`. Your environment variables are set in the Vercel project under **Settings > Environment Variables**. After the first deploy, add your live Vercel address to the Site URL and redirect URLs in step 3 above.

| Device | How to install |
| --- | --- |
| iPhone | Open the Vercel address in Safari, then **Share > Add to Home Screen** |
| Android | Open the Vercel address in Chrome, then **menu > Install app** |

> **iPhone sign-in:** sign in to the installed app with your **password**. Email links open in Safari, which doesn't share its sign-in with home-screen apps.

## How it works

- **Weights** are stored in kg and converted for display, so switching units never changes your data.
- **Active workouts** save to the screen first, then to the device, then to Supabase (see [`src/lib/active-workout-store.ts`](src/lib/active-workout-store.ts)). Sets logged without a connection are sent once you're back online. Starting and finishing a workout require a connection.
- **One workout at a time** can be in progress per account, enforced by the database. Open the app on another device and you continue the same workout.
- **Security** is enforced by Row Level Security in the database, not by the interface.
- **Rest timer:** the screen stays awake during a workout, because phones pause web apps when locked. If you lock the phone, the timer alert may not sound.

## Project structure

| Path | Contents |
| --- | --- |
| `supabase/schema.sql` | Tables, RLS policies, functions, 61 exercises, 4 routines |
| `src/proxy.ts` | Session refresh and sign-in redirects |
| `src/app` | Routes |
| `src/components/views` | One component per page |
| `src/components/workout` | Live logger, exercise picker, routine editor |
| `src/components/charts` | Charts and activity heatmap |
| `src/lib` | Supabase clients, sync, queries, calculations |
| `public/sw.js` | Offline support (production builds only) |

## Changing the app icon

Edit `public/icons/icon.svg`, then run:

```bash
node scripts/generate-icons.mjs
```
