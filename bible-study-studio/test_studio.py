import base64
from datetime import date
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from render_video import captions, load_assets, narrate, render, timecode
from studio import make_prompt, openai_draft, scout, validate_plan, youtube_candidates

EXAMPLES = Path(__file__).parent / "examples"


class StudioTests(unittest.TestCase):
    def test_scout_filters_snapshot_and_ranks_by_ratio(self):
        rows = [
            {"title": title, "views": views, "subscribers": subs, "published": published}
            for title, views, subs, published in [
                ("A", "10000", "100", "2026-12-07"),
                ("B", "40000", "1000", "2026-12-09"),
                ("Old", "90000", "100", "2026-10-07"),
                ("Hidden", "10000", "", "2026-12-08"),
                ("Future", "700000", "100", "2026-12-18"),
                ("Below threshold", "200", "10", "2026-12-08"),
            ]
        ]
        ranked, unknown = scout(rows, 30, 1000, 10, now=date(2026, 12, 13))
        self.assertEqual([(100, "A"), (40, "B")], [(ratio, name) for ratio, _, name, _ in ranked])
        self.assertEqual(["Hidden"], unknown)

    @patch.dict("os.environ", {"YOUTUBE_API_KEY": "test-key"})
    @patch("studio.request_json")
    def test_youtube_includes_ten_minute_studies_but_skips_shorts(self, request):
        def result(id_, duration):
            return {
                "id": id_, "contentDetails": {"duration": duration}, "statistics": {"viewCount": "12000"},
                "snippet": {"title": id_, "channelId": "channel", "publishedAt": "2026-12-08T11:00:00Z"},
            }

        request.side_effect = [
            {"items": [{"id": {"videoId": id_}} for id_ in ("review", "short")]},
            {"items": [result("review", "PT10M4S"), result("short", "PT30S")]},
            {"items": [{"id": "channel", "statistics": {"hiddenSubscriberCount": True}}]},
        ]
        rows = youtube_candidates("2 Timothy 2:15 Bible study", 30)
        self.assertEqual(["review"], [row["title"] for row in rows])
        self.assertEqual("", rows[0]["subscribers"])
        self.assertEqual("review,short", request.call_args_list[1].kwargs["query"]["id"])

    @patch.dict("os.environ", {"OPENAI_API_KEY": "test-key"})
    @patch("studio.request_json")
    def test_openai_script_uses_structured_output(self, request):
        request.return_value = {"status": "completed", "output": [
            {"type": "message", "content": [{"type": "output_text", "text": '{"title":"Test"}'}]},
        ]}
        self.assertEqual('{"title":"Test"}', openai_draft("prompt", "script"))
        schema = request.call_args.kwargs["body"]["text"]["format"]["schema"]
        self.assertFalse(schema["additionalProperties"])
        self.assertIn("passage", schema["required"])
        self.assertIn("narration", schema["properties"]["scenes"]["items"]["required"])
        self.assertIn("reference", schema["properties"]["scenes"]["items"]["required"])

    def test_study_prompt_asks_for_context_and_referenced_scripture(self):
        args = SimpleNamespace(
            notes=EXAMPLES / "notes.txt", language="ko", passage="Romans 3:19-24",
            kind="script", channel="Bible studies", angle="What does the law do?", minutes=8, tone="calm",
        )
        prompt = make_prompt(args)
        self.assertIn("anchored in 2 Timothy 2:15", prompt)
        self.assertIn("original audience", prompt)
        self.assertIn("label paraphrases", prompt)
        self.assertIn('"passage": "Romans 3:19-24"', prompt)
        self.assertIn('"reference":', prompt)
        self.assertIn("by the law is the knowledge of sin", prompt)

    def test_plan_rejects_bad_language_and_flags_the_invalid_scene(self):
        with self.assertRaisesRegex(ValueError, "language"):
            validate_plan({"language": []})
        plan = dict(title="Example", channel="Channel", passage="Romans 3:19-24", language="ko",
                    scenes=[{"chapter": "First"}])
        with self.assertRaisesRegex(ValueError, "Scene 1: narration"):
            validate_plan(plan)
        plan["scenes"][0]["narration"] = "Example narration"
        with self.assertRaisesRegex(ValueError, "Scene 1: reference"):
            validate_plan(plan)

    def test_bilingual_pilot_covers_the_same_scripture(self):
        en, ko = [validate_plan(json.loads((EXAMPLES / name).read_text(encoding="utf-8")))
                  for name in ("plan.json", "plan.ko.json")]
        self.assertEqual(["en", "ko"], [en["language"], ko["language"]])
        self.assertEqual(en["passage"], ko["passage"])
        self.assertEqual([scene["reference"] for scene in en["scenes"]],
                         [scene["reference"] for scene in ko["scenes"]])
        self.assertEqual(5, len({scene["chapter"] for scene in en["scenes"]}))
        self.assertIn("rightly dividing the word of truth", en["scenes"][0]["narration"])

    def test_caption_timestamps_support_unspaced_text(self):
        text = "これはタイミング付きのキャプションを検証するための一文です。" * 2
        start = [i / 10 for i in range(len(text))]
        end = [t + .1 for t in start]
        cues = captions(text, {
            "characters": list(text), "character_start_times_seconds": start, "character_end_times_seconds": end,
        }, end[-1])
        self.assertGreater(len(cues), 1)
        self.assertEqual(text, "".join(line for _, _, line in cues))
        self.assertAlmostEqual(end[-1], cues[-1][1])
        self.assertTrue(all(left[1] <= right[0] for left, right in zip(cues, cues[1:])))
        self.assertEqual("01:00:00,000", timecode(3599.9999, format="srt"))

    def test_asset_manifest_cannot_use_unapproved_path(self):
        with TemporaryDirectory() as temp:
            path = Path(temp) / "child"
            path.mkdir()
            outside = Path(temp) / "outside.png"
            outside.touch()
            manifest = path / "assets.json"
            manifest.write_text(json.dumps({
                "clue": {"file": "../outside.png", "credit": "Me", "permission": "Original"},
            }))
            with self.assertRaisesRegex(ValueError, "local JPG/PNG"):
                load_assets(manifest)

    @unittest.skipUnless(shutil.which("ffmpeg"), "FFmpeg is required")
    @patch("render_video.request_json")
    def test_elevenlabs_adapter_decodes_audio_and_preserves_alignment(self, request):
        samples = subprocess.check_output([
            "ffmpeg", "-v", "error", "-f", "lavfi", "-i", "sine=frequency=440:duration=1",
            "-f", "mp3", "-",
        ])
        alignment = {
            "characters": ["안", "녕"], "character_start_times_seconds": [0.1, 0.3],
            "character_end_times_seconds": [0.25, 0.5],
        }
        request.return_value = {"audio_base64": base64.b64encode(samples), "normalized_alignment": alignment}
        with TemporaryDirectory() as temp:
            path = Path(temp)
            self.assertEqual(alignment, narrate(path, "안녕", ("test-key", "voice-id")))
            self.assertTrue((path / "narration.wav").is_file())
        self.assertTrue(request.call_args.args[0].endswith("/voice-id/with-timestamps"))
        self.assertEqual("안녕", request.call_args.kwargs["body"]["text"])

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "FFmpeg tools are required")
    def test_render_uses_approved_image_and_keeps_streams_in_sync(self):
        with TemporaryDirectory() as temp:
            path = Path(temp)
            image = path / "approved still.png"
            subprocess.run(
                ["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=c=red:s=64x64",
                 "-frames:v", "1", "-threads", "1", str(image)], check=True,
            )
            manifest = path / "assets.json"
            manifest.write_text(json.dumps({
                "clue": {"file": image.name, "credit": "Studio test pattern", "permission": "Original"},
            }))
            plan = validate_plan({
                "language": "en", "title": "Test", "passage": "2 Timothy 2:15 (KJV)", "channel": "Demo",
                "scenes": [
                    {"chapter": "Opening", "narration": "This chapter uses an approved image.",
                     "reference": "2 Timothy 2:15 (KJV)", "visual_tag": "clue"},
                    {"chapter": "Read in context", "narration": "This one uses an original title card.",
                     "reference": "2 Timothy 2:15 (KJV)"},
                ],
            })
            out = path / "output with spaces"
            render(plan, manifest, out, None, True)
            streams = json.loads(subprocess.check_output([
                "ffprobe", "-v", "error", "-show_entries", "stream=codec_name,codec_type,width,height,duration",
                "-of", "json", str(out / "video.mp4"),
            ]))["streams"]
            video, audio = streams
            self.assertEqual(("h264", 1280, 720), (video["codec_name"], video["width"], video["height"]))
            self.assertEqual("aac", audio["codec_name"])
            self.assertAlmostEqual(float(video["duration"]), float(audio["duration"]), places=2)
            self.assertIn("approved image", (out / "captions.srt").read_text())
            self.assertIn("Read in context", (out / "chapters.txt").read_text())
            self.assertEqual("Primary passage: 2 Timothy 2:15 (KJV)\n\n00:00 2 Timothy 2:15 (KJV)\n",
                             (out / "scripture-references.txt").read_text())
            self.assertIn("Studio test pattern", (out / "visual-credits.txt").read_text())
            with self.assertRaisesRegex(ValueError, "already exists"):
                render(plan, manifest, out, None, True)


if __name__ == "__main__":
    unittest.main()
