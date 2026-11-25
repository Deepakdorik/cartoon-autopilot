# Cartoon Shorts: Remaining Steps

**Project:** Bunty Ki Duniya, 3 funny cartoon Shorts a day on **@SachMeinScience**
**Folder:** `D:\cartoon-autopilot\cartoon-autopilot`
**Last updated:** 25 Nov 2026

## Where it stands

- [x] Code written: story writer, comedy editor, cartoon renderer, voice, upload, weekly review
- [x] 14 tests pass, sample cartoon renders ([output/sample-cartoon-silent.mp4](output/sample-cartoon-silent.mp4))
- [x] Committed on this PC (commit `a7cba3c`), GitHub address already set
- [ ] **1. Create the GitHub repo** (you)
- [ ] **2. Push the code** (you or Claude)
- [ ] **3. Add 2 secrets** (you)
- [ ] **4. First test run** (you)
- [ ] **5. Check the first cartoon** (you)

Nothing has been posted yet.

## 1. Create the GitHub repo

1. Open [github.com/new](https://github.com/new), signed in as **Deepakdorik** (not Deepakd008-a11y).
2. **Repository name:** `cartoon-autopilot`
3. Choose **Private**.
4. Leave **Add a README**, **.gitignore** and **license** all off. The repo must be empty.
5. Click **Create repository**.

## 2. Push the code

Tell Claude "repo created, push", or run this in the project folder:

```powershell
git -c credential.gitHubAuthModes=browser push -u origin main
```

If GitHub asks you to sign in, choose **Deepakdorik**.

## 3. Add the 2 secrets

Open [Actions secrets](https://github.com/Deepakdorik/cartoon-autopilot/settings/secrets/actions) and click **New repository secret** for each one:

| Name | Value |
|---|---|
| `GEMINI_API_KEY` | The same Gemini key as the science project. Copy it from [AI Studio](https://aistudio.google.com/apikey) |
| `YOUTUBE_TOKEN_JSON` | The same YouTube token. Run the command below, then paste into the **Secret** box |

```powershell
Get-Content "D:\cartoon-autopilot\cartoon-autopilot\secrets\token.json" -Raw | Set-Clipboard
```

Never paste these into a chat.

## 4. First test run

1. Open [Cartoon Shorts](https://github.com/Deepakdorik/cartoon-autopilot/actions/workflows/cartoon-shorts.yml).
2. Click **Run workflow**, keep `main`, then click **Run workflow** again.
3. Open the run, then **make-and-upload**, then **Make and upload one cartoon**.

A real run takes **10 to 20 minutes**. Read the last lines of the log:

| Log shows | Meaning | What to do |
|---|---|---|
| `Uploaded: https://www.youtube.com/shorts/...` | **It worked** | Go to step 5 |
| `Nothing to do: the ... cartoon is already uploaded` (run lasts about 1 minute) | That time slot is used | Normal. Wait for the next slot |
| `503` "high demand" on every model | Google's free models are busy | Not a bug. Run it again later |
| `Rejected by the editor` 3 times | No story was good enough | Nothing posted. Run again; if it repeats, share the reasons with Claude |
| `quotaExceeded` | YouTube's daily upload limit is used up (shared with the science Shorts) | Resets at about 1:30 PM India time |
| `invalid_grant` | YouTube sign-in expired | Run `python -m autopilot.connect` in the science project and update both `YOUTUBE_TOKEN_JSON` secrets |
| Anything else | Unknown | Copy the last 20 lines to Claude |

**Time slots:** a run before 2 PM uses the **noon** slot, 2 to 6 PM the **afternoon** slot, after 6 PM the **evening** slot. Each slot posts once a day.

**Want the first ones private?** Before step 4, add a variable `PRIVACY_STATUS` = `private` in [Actions variables](https://github.com/Deepakdorik/cartoon-autopilot/settings/variables/actions). Delete it when you are happy, and later cartoons post publicly.

## 5. Check the first cartoon

On [@SachMeinScience](https://www.youtube.com/@SachMeinScience) or in [YouTube Studio](https://studio.youtube.com), check:

- [ ] The Hindi voice sounds natural and the mouths move with it
- [ ] The story makes sense and the punchline lands
- [ ] Captions match the voice
- [ ] Title is short and hashtags appear above it
- [ ] Nothing offensive or embarrassing

After that it runs by itself at **12:00 PM, 4:00 PM and 8:00 PM**. The first weekly report appears in `state/weekly-report.md` about 7 days after the first upload.

## Rules to keep

- **Keep it ₹0.** Never click Upgrade, Enable billing or Set up billing in Google.
- **Keep the repo private** and never commit the `secrets/` folder.
- **To pause:** open [Cartoon Shorts](https://github.com/Deepakdorik/cartoon-autopilot/actions/workflows/cartoon-shorts.yml), click `...`, then **Disable workflow**.

More detail: [START-HERE.md](START-HERE.md).
