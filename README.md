# My gym plan

A phone-friendly gym tracker with a 3D figure that shows the form, posture and muscles for 43 exercises. It also tracks meals, water, weight, sleep and a daily knee check.

## Put it online with GitHub Pages

1. Upload every file in this folder to the top level of a repository.
2. Open **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then **main** and **/ (root)**, and save.
4. After a minute or two the site opens at `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`.

There is no build step.

## Your data

Everything you log stays in your own browser (localStorage). It is not sent to GitHub or shared between devices. Use **Setup > Backup** to save or move it.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page layout and styles |
| `app.js` | Screens, tracking, alerts and saving |
| `data.js` | Workouts, meals and food values |
| `guide.js` | Muscles and body position for each exercise |
| `figure.js` | The 3D figure, equipment and barbell |

The 3D view uses three.js r128, loaded from cdnjs. Fonts come from Google Fonts.

## Health note

General fitness guidance, not medical advice. Get a doctor's or physio's clearance before training after surgery or if you are underweight.
