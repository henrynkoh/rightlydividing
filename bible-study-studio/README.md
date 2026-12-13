# Rightly Dividing Bible Study Studio

A standalone production workflow for *Rightly Dividing the Word of Truth*, anchored in [2 Timothy 2:14–18 (KJV)](https://www.biblegateway.com/passage/?search=2%20Timothy%202%3A14-18&version=KJV). It applies the research → script → narration → editing workflow from [머니버니’s interview with 구피디](https://www.youtube.com/watch?v=SjTr9DPLPVA) to Bible study. It works independently of the Next.js app and does not upload to YouTube.

> Study to shew thyself approved unto God, a workman that needeth not to be ashamed, rightly dividing the word of truth. — 2 Timothy 2:15 (KJV)

| Production step | How it serves the study |
|---|---|
| Scout | Find questions people ask about a passage. Search demand helps choose the question; it doesn’t settle the interpretation. |
| Plan | Read the paragraph. Note who is speaking, who is addressed, and what issue the passage answers. |
| Script | Open with a question, cite verified KJV wording, explain what you infer, and offer an application that follows from the text. |
| Narrate and edit | Read the study aloud, display Scripture references with each scene, and export a chaptered video, subtitles, and Scripture list. |

## Start with the law and grace

The first study opens with Paul’s warning to Timothy about harmful teaching, then applies that emphasis on context to four questions from the [existing comparison app](../src/data/comparisons.ts). Use these as chapters in the pilot or as starting points for four fuller studies.

| Study area | Key passage(s) | Guiding question |
|---|---|---|
| 이해도 · Understanding | Romans 3:19–24 | How can the law reveal sin and witness to God’s righteousness without justifying a sinner? |
| 실행력 · Practice | Galatians 5:13–16 | What does liberty under grace look like when we serve one another and walk in the Spirit? |
| 결과 · Result | Romans 6:15–23 | Why does Paul call death a wage, but eternal life a gift through Christ? |
| 상벌 · Justification and reward | Romans 3:28; 1 Corinthians 3:10–15 | How does Paul distinguish justification by faith from the testing of a builder’s work? |

## Run the pilot

Use Python 3.10+ and FFmpeg with `libx264`, `libass`, and, for offline narration, `libflite`. On Ubuntu, use `python3 ffmpeg fonts-dejavu-core fonts-noto-cjk`. The English pilot can be rendered without pip dependencies, API keys, or network calls:

```bash
cd bible-study-studio
python3 studio.py scout --csv examples/candidates.csv --as-of 2026-12-13
python3 studio.py draft ideas --passage "2 Timothy 2:14-18" --notes examples/notes.txt --language en
python3 studio.py render examples/plan.json --demo-voice --output exports/law-and-grace-en
```

The CSV’s figures are illustrative. Open `exports/law-and-grace-en/video.mp4`; the export also contains `captions.srt`, `chapters.txt`, `scripture-references.txt`, and `visual-credits.txt`. Offline speech is English only and its caption timing is estimated. The [Korean pilot](examples/plan.ko.json) is ready to render using ElevenLabs and a Korean font. Where it explains English KJV wording in Korean, it uses paraphrase. Each render needs a new output directory.

## Produce another study

1. **Scout a viewer question.** Run `python3 studio.py scout --query "디모데후서 2장 15절 율법과 은혜"` after enabling YouTube Data API v3 and setting `YOUTUBE_API_KEY`. The command ranks qualifying results by views per subscriber. It looks through up to 50 results for videos at least four minutes long from the last 30 days by default and excludes rows without public subscriber counts. Use `--csv` for a local snapshot with `title,views,subscribers,published,url` (URL optional; dates `YYYY-MM-DD`).
2. **Write source notes and draft.** Use [the pilot’s source notes](examples/notes.txt) as a model. Include exact KJV quotations, surrounding context, and cross-references. Print the prompts for ChatGPT, or set `OPENAI_API_KEY` and add `--generate` (sends the notes to OpenAI).

   ```bash
   python3 studio.py draft ideas --passage "Romans 3:19-28" --notes examples/notes.txt
   python3 studio.py draft script --passage "Romans 3:19-28" --notes examples/notes.txt \
     --angle "율법은 죄를 드러내는데, 무엇이 우리를 의롭다 하는가?" \
     --channel "진리의 말씀을 바르게 나누어" --minutes 8
   ```

   Save the response as plain `plan.json`, without Markdown fences, or append `--generate > plan.json` to generate it directly. Review every quotation and reference in context before rendering. Language defaults to Korean; choose `--language en` or `--language ja` for English or Japanese. Use `--tone` for narration style. `OPENAI_MODEL` overrides the default `gpt-4.1-mini`.
3. **Choose visuals.** With no assets file the studio uses original title cards. To use your own or licensed stills, create `assets.json` next to (or above) the images. Map each scene’s `visual_tag` to a local PNG/JPG, its credit, and a short record of the permission:

   ```json
   {
     "law and grace comparison": {
       "file": "images/law-and-grace.png",
       "credit": "Original diagram by the channel owner",
       "permission": "Owned by the channel"
     }
   }
   ```

4. **Narrate and render.** Set `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` for a voice you’re allowed to use. The renderer sends each scene’s narration to ElevenLabs’ multilingual model and uses the returned timing for subtitles when available. Run:

   ```bash
   python3 studio.py render examples/plan.ko.json --output exports/law-and-grace-ko
   ```

   Substitute your own `plan.json` when it’s ready and pass `--assets assets.json` if you prepared visuals. For Korean or Japanese, install a CJK font (the defaults are `Noto Sans CJK KR` and `Noto Sans CJK JP`), or choose an installed font with `--font`. Review the MP4, subtitles, and Scripture list before uploading manually. The pilot also includes [English and Korean titles, descriptions, and discussion prompts](examples/publish.md).

Provider accounts may have quotas or usage charges.

## Tests

From `bible-study-studio`, run `python3 -m unittest -v`. The FFmpeg integration tests also need `ffprobe`; API calls are mocked.
