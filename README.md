# Clip coach

A clipping workspace for Vyro, Whop Content Rewards and Clipping.io campaigns, from the brief to a tracked payout. Black theme, sidebar on the left, and it installs as an app.

## What's in it

- **Home** – a big earnings-goal progress bar (estimated vs paid out), a bar showing every clip by stage, key stats, a do-next list, and earnings by campaign.
- **Sidebar** – navigation, add a campaign by pasting its link, a do-next widget and a campaigns widget with progress bars.
- **Clips** – every clip across campaigns, filtered by stage (Planned → Edited → Captioned → Posted → Submitted → Paid) or searched.
- **Campaigns** – a 7-step guide per campaign: read the brief, get the source, find the moments, edit, write the caption, post, submit and track.
- **Clipper** – cuts vertical 9:16 clips from your source video right in the app: crop or fit over a blurred background, hook text for the first seconds, a line along the bottom. It can scan the audio to find the loudest moments, and make every clip in a campaign in one go. Your video never leaves your computer. Clips record in real time, so keep the window on screen while it works (Chrome or Edge on a computer).

The do-next list moves each clip forward: copy its post links, open the campaign on Vyro or Whop, mark it submitted, and update views every 24 hours.

## Turn it into an app

1. Turn on GitHub Pages: repo **Settings → Pages → Deploy from a branch → `main` / `(root)` → Save**.
2. Open `https://horsmancode.github.io/Clipping/` in Edge or Chrome.
3. Click **Install as app** in the sidebar, or the install icon in the address bar. On a phone, use **Add to Home screen**.

It then opens in its own window with its own icon, and still opens without internet.

## Where your data is saved

On GitHub Pages and in the installed app, campaigns are saved **on that device** (browser storage). The version hosted on Claude also saves to your Claude account and has Claude buttons for reading briefs, finding moments and writing captions.

## How it links to Vyro and Whop

Neither site lets other tools read your views or earnings, so Clip coach opens the right campaign page and copies your post links for you to submit. Copy views and payouts back from their dashboards.

## Never commit passwords

This app never asks for passwords. Don't add account logins, `.docx` notes or `.env` files to this repo; `.gitignore` blocks the common ones.
