# Regulatory Labs

**3D films for Regulatory Affairs**

Open it here: **<https://shashank-pharma.github.io/regulatory-labs/>**

A free website for M.Pharm Regulatory Affairs. Each chapter is a short 3D film with voice, captions and key points. You can stop it, turn the objects, tap them and do small hands-on tasks.

There is one subject now: **MRA 101T, Good Regulatory Practice**, Semester 1. It has 5 units, 79 chapters and 17 tasks, about 2 h 35 min.

> Technical numbers, such as water limits and how long to keep records, and some older dates are not yet checked against the official text. For an exam or for work, follow the official document.

## How to use it

- Open [the site](https://shashank-pharma.github.io/regulatory-labs/), choose a unit and press Play. There is no login, no payment, no advertising and no tracking. Your place is kept only in your own browser.
- **At home:** press "Save for offline" on the subject page to watch without internet. It needs about 50 MB.
- **In class:** open the same site on the smart board. Turn on "Stop at each point" and the film waits after every point.
- **As an app:** see "Get the app" on the home page. Installing and saving for offline are two separate steps.

## How to run it on your computer

You need Python 3 and a modern browser. Nothing has to be installed or built.

```
python3 -m http.server 8123
```

Then open <http://localhost:8123/>. Opening `index.html` with a double-click does not work, because browsers block modules in local files.

The site is plain HTML, CSS and JavaScript. It also runs from a subfolder, as on GitHub Pages.

### Videos from faculty

The films do not need any server. Only the extra videos from faculty use [Supabase](https://supabase.com/).

If you make your own copy of this site, **empty both values in `config.js`**, or put in your own Supabase project. For your own project, run `supabase/setup.sql` once in a new, empty project, turn off public sign-ups, and add your faculty in the Supabase dashboard. The page for them is `/faculty/`. Only the project address and the publishable key belong in `config.js`, never a secret key.

## What is in the folders

| Path | What it is |
|---|---|
| `index.html`, `sw.js` | The student site and its offline support |
| `faculty/` | The faculty site: sign in, add and manage videos |
| `player/` | The player, shared by all subjects |
| `content/sem1/mra101t/` | The subject: scenes, voice, pictures and data |
| `script/mra101t/` | The narration and key points. Correct a fact here first |
| `tools/`, `work/tts/` | Scripts that build the data and the voice, and the tests |
| `supabase/setup.sql` | Database rules for the faculty videos |

After any change to the student site run `python3 tools/build.py`. It writes `files.json`, so that people with saved films get a note about the new version.

## How to add a subject

1. Make a folder such as `content/sem1/<subject>/` with `subject.json`, `scenes/`, `data/` and `audio/`. Use `content/sem1/mra101t/` as the example. Take a new `id` in `subject.json`: progress is saved under it.
2. Write the narration in `script/<subject>/u1.txt` and so on, in the same form as the existing files.
3. Write the scenes in `scenes/u1.js` and so on. The 3D objects to build with are in `player/js/props.js`.
4. Make the data and the voice. **`tools/parse.py`, `tools/tts.py` and `tools/build.py` still work for `mra101t` only.** Change the paths and the number of units at the top of each before you use them for another subject.
5. Run `python3 tools/build.py`. It puts every folder with a `subject.json` into `catalog.json`. The player needs no change.

Making the voice again needs the Python packages `kokoro-onnx soundfile numpy openvino`, the program `ffmpeg`, and the two model files `kokoro-v1.0.onnx` and `voices-v1.0.bin` in `work/tts/`.

## Tests

`npm install`, Google Chrome and the local server from above are needed. Then run one at a time:

```
node tools/pages.mjs
node tools/film.mjs
node tools/tasks.mjs
node tools/resume.mjs
node tools/gaps.mjs all 4
node tools/faculty.mjs
node tools/offline.mjs
```

To test another address, put it in front: `SITE=http://localhost:9000/regulatory-labs/ node tools/pages.mjs`. For the offline test it is `UNDER=/regulatory-labs/ node tools/offline.mjs`.

## Licences

Made by **Shashank Limje**.

- **Code:** [MIT](LICENSE.txt)
- **Content** (films, text, voice, pictures, 3D scenes, in `content/`, `script/` and `work/tts/`): [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), see [LICENSE-CONTENT.txt](LICENSE-CONTENT.txt)

You may use, share and change the content if you name the author, link to the licence, say what you changed, and share your version under the same licence. Example: "Regulatory Labs by Shashank Limje, CC BY-SA 4.0".

## Credits

Faculty lecture notes were used with permission.

Parts made by others that are in this repository:

| Part | Used for | Licence |
|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) r172, © 2010-2024 three.js authors | 3D | MIT, [text](player/js/vendor/three-LICENSE.txt) |
| [Anek Latin](https://github.com/EkType/Anek), © 2021 The Anek Project Authors | Font | SIL Open Font License 1.1, [text](player/fonts/anek-LICENSE.txt) |

Tools used to make the voice and to test. They are not in this repository:

| Part | Used for | Licence |
|---|---|---|
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), voice `af_heart` | The voice is made by this model, not by a person | Apache 2.0 |
| [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) | Runs the voice model | MIT |
| [Playwright](https://github.com/microsoft/playwright) | Tests | Apache 2.0 |

The licences of three.js, Anek, Kokoro and kokoro-onnx were checked at their sources on 26 December 2026.
