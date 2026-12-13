"""Render approved stills or original title cards with narration and captions."""

import base64
import json
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory
import unicodedata
from urllib.parse import quote
import wave

from studio import request_json, require_env

WIDTH, HEIGHT, FPS, RATE = 1280, 720, 25, 48000
FRAME_SAMPLES = RATE // FPS
COLORS = ("172741", "19353A", "322541", "3D302F")


def load_assets(manifest):
    if manifest is None:
        return {}
    data = json.loads(manifest.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError("The assets manifest must be an object keyed by visual tag.")
    assets = {}
    root = manifest.parent.resolve()
    for tag, entry in data.items():
        if not isinstance(entry, dict) or not all(
            isinstance(entry.get(key), str) and entry[key].strip() for key in ("file", "credit", "permission")
        ):
            raise ValueError(f"Asset {tag!r} needs file, credit, and permission fields.")
        name = Path(entry["file"])
        path = (root / name).resolve()
        if (name.is_absolute() or not path.is_relative_to(root) or not path.is_file()
                or path.suffix.lower() not in {".jpg", ".jpeg", ".png"}):
            raise ValueError(f"Asset {tag!r} must be a local JPG/PNG under the manifest directory.")
        assets[tag] = {**entry, "file": path}
    return assets


def ffmpeg(directory, *args):
    subprocess.run(
        ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", *map(str, args)],
        cwd=directory, check=True,
    )


def narrate(directory, text, voice):
    if voice is None:
        (directory / "narration.txt").write_text(text, encoding="utf-8")
        ffmpeg(directory, "-f", "lavfi", "-i", "flite=textfile=narration.txt:voice=slt",
               "-ar", RATE, "-ac", 1, "narration.wav")
        return None

    key, voice_id = voice
    result = request_json(
        f"https://api.elevenlabs.io/v1/text-to-speech/{quote(voice_id, safe='')}/with-timestamps",
        service="ElevenLabs", headers={"xi-api-key": key},
        query={"output_format": "mp3_44100_128"},
        body={"text": text, "model_id": "eleven_multilingual_v2"},
    )
    (directory / "narration.mp3").write_bytes(base64.b64decode(result["audio_base64"], validate=True))
    ffmpeg(directory, "-i", "narration.mp3", "-ar", RATE, "-ac", 1, "narration.wav")
    return result.get("normalized_alignment") or result.get("alignment")


def caption_ranges(text, width=54):
    """Split near punctuation or word boundaries, also handling unspaced text."""
    start = end = columns = 0
    boundary = None
    while end < len(text):
        char = text[end]
        columns += 2 if unicodedata.east_asian_width(char) in ("W", "F") else 1
        if end > start and columns > width:
            stop = boundary if boundary and boundary - start >= (end - start) // 2 else end
            yield start, stop
            start = end = stop
            columns, boundary = 0, None
        else:
            end += 1
            if char.isspace() or char in ".,!?;:。！？，、":
                boundary = end
    if start < len(text):
        yield start, len(text)


def captions(text, alignment, duration):
    if alignment:
        chars = alignment["characters"]
        starts = alignment["character_start_times_seconds"]
        ends = alignment["character_end_times_seconds"]
        if len(chars) == len(starts) == len(ends) and all(len(char) == 1 for char in chars):
            text = "".join(chars)
        else:
            alignment = None
    cues = []
    for first, last in caption_ranges(text):
        line = " ".join(text[first:last].split())
        if not line:
            continue
        start = starts[first] if alignment else duration * first / len(text)
        end = ends[last - 1] if alignment else duration * last / len(text)
        start = min(duration, max(0, start, cues[-1][1] if cues else 0))
        end = min(duration, end)
        if end > start:
            cues.append((start, end, line))
    return cues


def timecode(seconds, *, format):
    scale = {"srt": 1000, "ass": 100, "chapter": 1}[format]
    ticks = round(seconds * scale) if format != "chapter" else int(seconds)
    whole, fraction = divmod(ticks, scale)
    minutes, second = divmod(whole, 60)
    hour, minute = divmod(minutes, 60)
    if format == "srt":
        return f"{hour:02}:{minute:02}:{second:02},{fraction:03}"
    if format == "ass":
        return f"{hour}:{minute:02}:{second:02}.{fraction:02}"
    return f"{hour}:{minute:02}:{second:02}" if hour else f"{minute:02}:{second:02}"


def ass_text(value):
    # Prevent narration/metadata from becoming ASS override tags.
    return " ".join(value.split()).translate(str.maketrans({"\\": "＼", "{": "｛", "}": "｝"}))


def overlays(plan, scene, cues, duration, font, has_image, chapter_number, is_first_scene):
    lines = [
        "[Script Info]", "ScriptType: v4.00+", f"PlayResX: {WIDTH}", f"PlayResY: {HEIGHT}", "WrapStyle: 0",
        "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
        "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, "
        "Alignment, MarginL, MarginR, MarginV, Encoding",
    ]
    for style, size, color, bold, align, margin, outline in (
        ("Caption", 42, "00FFFFFF", 0, 2, 66, 4),
        ("Chapter", 27, "00FFFFFF", -1, 7, 48, 2),
        ("Reference", 27, "00CFFFE0", -1, 9, 48, 2),
        ("Title", 55, "00FFFFFF", -1, 5, 0, 2),
        ("Channel", 26, "00CFFFE0", 0, 8, 205, 2),
    ):
        margin_left = 640 if style == "Reference" else 60
        margin_right = 640 if style == "Chapter" else 60
        lines.append(
            f"Style: {style},{font},{size},&H{color},&H000000FF,&H00111B2D,&H80111B2D,"
            f"{bold},0,0,0,100,100,0,0,1,{outline},0,{align},{margin_left},{margin_right},{margin},1"
        )
    lines.extend(["[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"])

    def add(style, start, end, text):
        if text and timecode(start, format="ass") != timecode(end, format="ass"):
            lines.append(
                f"Dialogue: 0,{timecode(start, format='ass')},{timecode(end, format='ass')},"
                f"{style},,0,0,0,,{ass_text(text)}"
            )

    add("Chapter", 0, duration, f"{chapter_number:02}  /  {scene['chapter']}")
    add("Reference", 0, duration, scene["reference"])
    if not has_image:
        add("Channel", 0, duration, plan["channel"])
        add("Title", 0, duration, plan["title"] if is_first_scene else scene["chapter"])
    for start, end, line in cues:
        add("Caption", start, end, line)
    return "\n".join(lines) + "\n"


def render(plan, manifest, output, font, demo_voice):
    if demo_voice and plan["language"] != "en":
        raise ValueError("--demo-voice only supports English; use an ElevenLabs voice for Korean or Japanese.")
    if not shutil.which("ffmpeg"):
        raise ValueError("FFmpeg is required. Install a build with libass, libx264 and (for demo voice) libflite.")
    if output.exists():
        raise ValueError(f"{output} already exists. Choose a new output directory.")
    font = font or {"en": "DejaVu Sans", "ko": "Noto Sans CJK KR", "ja": "Noto Sans CJK JP"}[plan["language"]]
    if "," in font or any(char in font for char in "\r\n"):
        raise ValueError("Font must be a family name without commas or line breaks.")
    assets = load_assets(manifest)
    voice = None if demo_voice else (
        require_env("ELEVENLABS_API_KEY"), require_env("ELEVENLABS_VOICE_ID"),
    )
    output.parent.mkdir(parents=True, exist_ok=True)
    try:
        with TemporaryDirectory(prefix=".study-render-", dir=output.parent) as temp:
            work = Path(temp)
            final = work / "export"
            final.mkdir()
            build_video(work, final, plan, assets, font, voice)
            final.rename(output)
    except subprocess.CalledProcessError:
        raise ValueError("FFmpeg could not render the video; see its diagnostic above.") from None


def build_video(work, final, plan, assets, font, voice):
    all_cues, chapters, clips, credits = [], [], [], {}
    references = {}
    elapsed = 0
    with wave.open(str(work / "audio.wav"), "wb") as track:
        track.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        for index, scene in enumerate(plan["scenes"], start=1):
            directory = work / f"scene-{index:03}"
            directory.mkdir()
            script = scene["narration"]
            alignment = narrate(directory, script, voice)
            with wave.open(str(directory / "narration.wav"), "rb") as audio:
                count = audio.getnframes()
                frames = (count + FRAME_SAMPLES - 1) // FRAME_SAMPLES
                if not frames:
                    raise ValueError(f"No narration audio was produced for scene {index}.")
                track.writeframesraw(audio.readframes(count) + bytes(2 * (frames * FRAME_SAMPLES - count)))
            duration = frames / FPS
            offset = elapsed / FPS
            cues = captions(script, alignment, count / RATE)
            all_cues.extend((start + offset, end + offset, line) for start, end, line in cues)
            if not chapters or chapters[-1][1] != scene["chapter"]:
                chapters.append((offset, scene["chapter"]))
            references.setdefault(" ".join(scene["reference"].split()), offset)
            elapsed += frames

            asset = assets.get(scene["visual_tag"])
            if asset:
                credits[scene["visual_tag"]] = asset
                inputs = ("-f", "image2", "-pattern_type", "none", "-loop", "1",
                          "-framerate", FPS, "-i", asset["file"])
            else:
                color = COLORS[(index - 1) % len(COLORS)]
                inputs = ("-f", "lavfi", "-i", f"color=0x{color}:s={WIDTH}x{HEIGHT}:r={FPS}")
            (directory / "overlay.ass").write_text(
                overlays(plan, scene, cues, duration, font, bool(asset), len(chapters), index == 1),
                encoding="utf-8",
            )
            filters = (
                f"scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=decrease,"
                f"pad={WIDTH}:{HEIGHT}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p,"
                "ass=overlay.ass"
            )
            ffmpeg(directory, "-filter_threads", "1", *inputs,
                   "-vf", filters, "-frames:v", frames, "-an", "-c:v", "libx264",
                   "-threads", "2", "-preset", "veryfast", "-pix_fmt", "yuv420p", "clip.mp4")
            clips.append(f"file 'scene-{index:03}/clip.mp4'\n")

    (work / "clips.txt").write_text("".join(clips), encoding="ascii")
    ffmpeg(work, "-f", "concat", "-safe", "1", "-i", "clips.txt", "-i", "audio.wav",
           "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac",
           "-b:a", "128k", "-movflags", "+faststart", final / "video.mp4")
    subtitle_file = "\n\n".join(
        f"{i}\n{timecode(start, format='srt')} --> {timecode(end, format='srt')}\n{line}"
        for i, (start, end, line) in enumerate(all_cues, start=1)
    )
    (final / "captions.srt").write_text(subtitle_file + "\n", encoding="utf-8")
    (final / "chapters.txt").write_text(
        "".join(f"{timecode(offset, format='chapter')} {' '.join(label.split())}\n" for offset, label in chapters),
        encoding="utf-8",
    )
    (final / "scripture-references.txt").write_text(
        f"Primary passage: {' '.join(plan['passage'].split())}\n\n"
        + "".join(f"{timecode(offset, format='chapter')} {reference}\n" for reference, offset in references.items()),
        encoding="utf-8",
    )
    (final / "visual-credits.txt").write_text(
        "".join(f"{tag}: {asset['credit']} — {asset['permission']}\n" for tag, asset in credits.items())
        or "Original title cards only. No third-party visuals used.\n",
        encoding="utf-8",
    )
