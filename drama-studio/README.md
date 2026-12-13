# Drama Review Studio

A standalone command-line setup for the workflow demonstrated in [머니버니’s interview with 구피디](https://www.youtube.com/watch?v=SjTr9DPLPVA). It uses original commentary and next-episode predictions as the format. This is an independent implementation, not the presenter’s private topic collector, prompts, or editor. It does not publish to YouTube.

| Video | Workflow | In this studio |
|---|---|---|
| [00:38](https://youtu.be/SjTr9DPLPVA?t=38) | Explain clues and predict what comes next instead of recapping the episode | The drafting prompts separate verified events, interpretation, and predictions |
| [08:44](https://youtu.be/SjTr9DPLPVA?t=524) | Check Naver drama ratings and look for recent reviews with unusually high views for the channel size | `scout` ranks a CSV or public YouTube search results by views per subscriber |
| [11:03](https://youtu.be/SjTr9DPLPVA?t=663) | Brainstorm angles with ChatGPT, pick one, then draft a hook and script | `draft ideas` and `draft script` print reusable prompts or generate with OpenAI |
| [13:17](https://youtu.be/SjTr9DPLPVA?t=797) | Generate voiceover in ElevenLabs, then arrange visuals and captions in CapCut | `render` generates narration and exports a captioned MP4 with FFmpeg |
| [16:25](https://youtu.be/SjTr9DPLPVA?t=985) | The private app integrates scripting, dubbing, visual placement, captions, and on-screen labels | This studio places approved visuals by scene tag or makes original title cards; renders headings and optional character labels |

The interview’s ₩3 billion figure is reported **annual sales across multiple business activities**, not annual revenue from a single YouTube channel. The ₩32.8 million month and ₩14 million video are the presenter’s reported results, not projections.

## Run the sample

Use Python 3.10+ and FFmpeg with `libx264`, `libass`, and, for the offline sample, `libflite`. On Ubuntu, install `python3 ffmpeg fonts-dejavu-core fonts-noto-cjk` with the system package manager. If a local FFmpeg build lacks `libflite`, use a build that includes it for the demo. No pip dependencies, accounts, API keys, or network calls are required for these commands:

```bash
cd drama-studio
python3 studio.py scout --csv examples/candidates.csv --as-of 2026-12-13
python3 studio.py draft ideas --notes examples/notes.txt --show "The Last Platform" --language en
python3 studio.py render examples/plan.json --demo-voice --output exports/demo
```

Open `exports/demo/video.mp4`. The export also contains `captions.srt`, `chapters.txt`, and `visual-credits.txt`. The demo voice is English only, and its caption timing is estimated. Each render needs a new output directory.

## Produce your own video

1. **Scout.** Check [Naver’s weekly drama ratings](https://search.naver.com/search.naver?query=드라마%20시청률) and pick a title. Run `python3 studio.py scout --query "드라마 제목 다음화 예측"` after enabling YouTube Data API v3 and setting `YOUTUBE_API_KEY`. The command looks through up to 50 search results for videos at least four minutes long from the last 30 days by default. It excludes rows without public subscriber counts. You can also use `--csv` with your own snapshot (columns: `title,views,subscribers,published,url`; URL optional, publication date `YYYY-MM-DD`). Treat the ratio as a discovery signal, not a forecast.
2. **Draft.** Create `notes.txt` with sourced episode/trailer details. Print the prompts and paste them into ChatGPT, or set `OPENAI_API_KEY` and add `--generate` (sends notes to OpenAI). Review the angle before generating the JSON plan. Check the draft’s facts, names, spoiler notice, and predictions before rendering.

   ```bash
   python3 studio.py draft ideas --show "드라마 제목" --notes notes.txt
   python3 studio.py draft script --show "드라마 제목" --notes notes.txt \
     --angle "마지막 장면에 나온 단서" --channel "내 채널" --minutes 10
   ```

   Save the script response as plain `plan.json`, without Markdown fences. For direct generation, append `--generate > plan.json` to the script command. Language defaults to Korean; choose `--language en` or `--language ja` for English or Japanese. Use `--tone` to describe your channel’s voice. If you use OpenAI, `OPENAI_MODEL` overrides the default `gpt-4.1-mini`.
3. **Choose visuals.** With no assets file the studio uses original title cards. To use your own or licensed stills, create `assets.json` next to (or above) the images. Map each scene’s `visual_tag` to a local PNG/JPG, its credit, and a short record of the permission:

   ```json
   {
     "station clock": {
       "file": "images/clock.jpg",
       "credit": "Photo by the channel owner",
       "permission": "Original photo; owned by the channel"
     }
   }
   ```

   Behind-the-scenes and actor profile photos aren’t automatically licensed. An absent Content ID match is not permission, and YouTube’s [reused-content monetization review](https://support.google.com/youtube/answer/1311392) is separate from copyright.
4. **Narrate and render.** Set `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` for a voice you’re allowed to use. The renderer sends each scene’s narration to ElevenLabs’ multilingual model and uses the returned timing for subtitles when available. Run:

   ```bash
   python3 studio.py render plan.json --assets assets.json --output exports/first-episode
   ```

   Omit `--assets` if using only title cards. For Korean or Japanese, install a CJK font (the defaults are `Noto Sans CJK KR` and `Noto Sans CJK JP`), or choose an installed font with `--font`. Review the MP4, subtitles, and credits before manually uploading. The text chapter list can be copied into a description once it meets YouTube’s chapter requirements.

Provider usage is optional and subject to account quotas and billing. The workflow does not download drama media, monitor topics in the background, or enroll in the presenter’s class.

## Tests

From `drama-studio`, run `python3 -m unittest -v`. The FFmpeg integration tests also need `ffprobe`; API calls are mocked.
