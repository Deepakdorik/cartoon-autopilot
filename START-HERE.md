# Bunty Ki Duniya: Cartoon Shorts, Start Here

**Last updated:** 25 Nov 2026

**What it is:** original funny cartoon mini-stories in Hinglish, posted to the same channel as the science Shorts, **@SachMeinScience**, at about **12:00 PM, 4:00 PM and 8:00 PM India time**. Everything is free (₹0). It runs on GitHub, even when your PC is off.

**Current status: live on GitHub ([Deepakdorik/cartoon-autopilot](https://github.com/Deepakdorik/cartoon-autopilot)) and posting publicly by itself. The first cartoon went up on 25 Nov 2026.**

**This PC has no Git.** GitHub is the real copy of the project; the D: folder is not kept in sync. Never upload the `state/` folder from this PC: it would overwrite the upload history.

**How a video is doing:** open [`state/performance.md`](https://github.com/Deepakdorik/cartoon-autopilot/blob/main/state/performance.md). It shows every Short's views on each of its first 7 days and is updated with every run.

**To check the animation without posting:** run [Preview cartoon](https://github.com/Deepakdorik/cartoon-autopilot/actions/workflows/preview.yml). It renders the sample story silently and saves frames to the [preview-frames](https://github.com/Deepakdorik/cartoon-autopilot/tree/preview-frames/preview) branch.

## How to restart with Claude

Open Claude Code in `D:\cartoon-autopilot\cartoon-autopilot` and paste:

```text
Read START-HERE.md and continue from "Resume here". Do not ask me to paste keys or tokens in chat.
```

## Resume here

### Step 1: Create the empty GitHub repo

1. Open [github.com/new](https://github.com/new) signed in as **Deepakdorik**.
2. Name: `cartoon-autopilot`. Choose **Private**. Do not add a README, .gitignore or licence.
3. Click **Create repository**.

### Step 2: Push the code

```powershell
git -c credential.gitHubAuthModes=browser push -u origin main
```

### Step 3: Add the 2 secrets

Open [Actions secrets](https://github.com/Deepakdorik/cartoon-autopilot/settings/secrets/actions), click **New repository secret** for each:

| Name | Value |
|---|---|
| `GEMINI_API_KEY` | The same Gemini key as the science project (copy it from [AI Studio](https://aistudio.google.com/apikey)) |
| `YOUTUBE_TOKEN_JSON` | The same YouTube token. Copy it with the command below, then paste into the box |

```powershell
Get-Content "D:\cartoon-autopilot\cartoon-autopilot\secrets\token.json" -Raw | Set-Clipboard
```

### Step 4: First run

1. Open [Cartoon Shorts](https://github.com/Deepakdorik/cartoon-autopilot/actions/workflows/cartoon-shorts.yml), click **Run workflow**, then **Run workflow** again.
2. A real run takes 10 to 20 minutes. Success ends with `Uploaded: https://www.youtube.com/shorts/...`.
3. Watch it on the channel. If you want the first ones private, first add a variable `PRIVACY_STATUS` = `private` in [Actions variables](https://github.com/Deepakdorik/cartoon-autopilot/settings/variables/actions), and delete it when happy.

A manual run only posts if that time slot is still free: before 2 PM it uses the **noon** slot, 2 to 6 PM the **afternoon** slot, after 6 PM the **evening** slot. If the slot is used, the run ends in about 1 minute with "Nothing to do". That is normal.

## How each cartoon is made

1. Reads popular comedy titles on YouTube India, only to sense what people find funny today. Nothing is copied.
2. Gemini writes a new story in one of 7 rotating styles, with the recurring cast: **Bunty**, **Pinky**, **Dadi**, **Verma Uncle** and **Moti** the dog.
3. Code checks it: length, cast, blocked words (religion, caste, politics, brands, alcohol, body shaming and more), and that it does not repeat an earlier story.
4. A separate Gemini "comedy editor" reviews it. It must be original, respectful, honest in its title, have a scroll-stopping hook, and score at least 7/10 for funny.
5. If it fails 3 times, **nothing is posted**. If the code's tests fail, nothing is posted either.
6. The Hindi voice is one storyteller performing every character. The animation has outlined characters with squash and stretch, a moving camera (push-ins, punch-ins on big reactions, a hard zoom on the punchline), comic reaction bubbles ("KYA?!", "HAHA!"), speed lines, white-flash scene changes and highlighted karaoke captions. Sound: original music with a beat, whooshes, pops, a "boing" on jumps and a rimshot on the punchline.
7. It uploads publicly as category Comedy, **not** "made for kids". The title follows patterns that do well on Indian Shorts (with at most one emoji). Up to 10 hashtags: 4 from the story first, then #Shorts #HindiCartoon #DesiComedy #Funny #Comedy #Cartoon. The description ends with a question to get comments.
8. Every run records each Short's views, likes and comments for its first 7 days in `state/performance.md`.

Every 7 days the weekly review reads views, likes and comments, writes [`state/weekly-report.md`](https://github.com/Deepakdorik/cartoon-autopilot/blob/main/state/weekly-report.md), and steers the next week's stories. It can never switch off the checks.

## Things to know

- **5 Shorts a day in total** on one channel (2 science + 3 cartoons). YouTube's free upload limit is about 6 uploads a day for the whole Google project, so there is almost no room for retries. If uploads fail with `quotaExceeded`, the limit was reached; it resets at about 1:30 PM India time.
- **Two niches on one channel** can confuse YouTube's recommendations. Watch the weekly reports; if both kinds of Shorts lose views, move the cartoons to their own channel.
- Gemini's free models are sometimes busy (503). The run waits and retries; if it still fails, the next slot usually works.
- **Keep it ₹0.** Never click Upgrade or Enable billing in Google.
- **Never share secrets.** The `secrets/` folder is never uploaded.

## Project map

| Path | Purpose |
|---|---|
| `autopilot/config.py` | Cast, story styles, settings, times, models |
| `autopilot/brain.py` | Story writer and comedy editor prompts |
| `autopilot/gemini.py` | Free Gemini calls with busy fallback |
| `autopilot/quality.py` | Code checks for every story |
| `autopilot/render.py` | Backgrounds, characters, lip-sync, music, effects |
| `autopilot/drawing.py` | Fonts, shapes and karaoke captions |
| `autopilot/voice.py` | Hindi storyteller voice |
| `autopilot/youtube.py` | Channel lock and upload |
| `autopilot/history.py` | No repeats, 3 slots a day |
| `autopilot/strategy.py` | Weekly review |
| `autopilot/tracker.py` | 7-day views tracking, writes `state/performance.md` |
| `.github/workflows/cartoon-shorts.yml` | 12 PM, 4 PM, 8 PM schedule |
| `.github/workflows/preview.yml` | Test render without uploading |

## Useful commands

Run the tests (uses the science project's Python):

```powershell
..\shorts-autopilot\.venv\Scripts\python -m unittest discover -s tests -t .
```

Make a silent sample cartoon without uploading:

```powershell
$env:TTS_PROVIDER='dry'; ..\shorts-autopilot\.venv\Scripts\python -m autopilot.run --fixture fixtures/sample.json
```
