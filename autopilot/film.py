"""Makes one 3D Short from the society "Dhamaka Heights", in three steps that run as separate GitHub jobs:

  python -m autopilot.film write WORK                 story, voices and cuts           -> WORK/daily.json, WORK/voice/
  python -m autopilot.film draw WORK PART OF OUT      one part of the pictures         -> OUT/part-03.mp4
  python -m autopilot.film sound WORK OUT             music, effects and voices mixed  -> OUT/sound.wav
                                                      and the thumbnail                -> OUT/cover.jpg
  python -m autopilot.film post WORK PARTS [--upload] joins, checks and uploads it     -> output/cartoon-....mp4

The science channel (project shorts-autopilot) writes and uploads its own stories and uses the studio in between:

  python -m autopilot.film voice WORK                 records the voices of WORK/daily.json
  python -m autopilot.film finish WORK PARTS OUT      joins and checks it                -> OUT/video.mp4, OUT/thumb.jpg

The pictures come from the studio page (studio/daily.html) in a Chrome without a window. Drawing is slow without a
graphics card, so many computers each draw one part at the same time; GitHub gives public projects those for free."""
import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from . import config, history

STUDIO = config.ROOT / "studio"
TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
         ".json": "application/json; charset=utf-8", ".wav": "audio/wav"}
CHROMES = ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser")
STUCK_AFTER = 300  # seconds without a new picture before the browser is started again
SHORT = (config.WIDTH, config.HEIGHT)  # a story may name its own "size": a long episode is made for the wide screen
FIRST_AFTER = 900  # the first picture takes longest: a slow computer needs minutes to build the rooms (28 Dec 2026)


# ---------- the studio in a browser without a window ----------
class Desk:
    """Everything one page sends back: pictures go straight into the video, files are saved."""

    def __init__(self, work: Path, out: Path, video: Path | None):
        self.work, self.out, self.video = work, out, video
        self.done, self.failed, self.frames, self.last = threading.Event(), "", 0, time.monotonic()
        self.lock, self.encoder = threading.Lock(), None

    def add_frame(self, data: bytes) -> None:
        with self.lock:
            if self.encoder is None:
                self.encoder = subprocess.Popen([
                    "ffmpeg", "-y", "-loglevel", "error", "-f", "mjpeg", "-framerate", str(config.FPS), "-i", "-",
                    "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-r", str(config.FPS),
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-bf", "0", str(self.video)],
                    stdin=subprocess.PIPE)
            self.encoder.stdin.write(data)
            self.frames, self.last = self.frames + 1, time.monotonic()

    def close(self) -> None:
        if self.encoder:
            self.encoder.stdin.close()
            if self.encoder.wait(timeout=300):
                raise RuntimeError("The video part could not be written")


def _handler(desk: Desk):
    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def _answer(self, status: int, body: bytes = b"", kind: str = "text/plain") -> None:
            self.send_response(status)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):  # noqa: N802
            path = find_file(desk.work, urlparse(self.path).path)
            if path is None:
                self._answer(404)
            else:
                self._answer(200, path.read_bytes(), TYPES.get(path.suffix, "application/octet-stream"))

        def do_POST(self):  # noqa: N802
            url, data = urlparse(self.path), self.rfile.read(int(self.headers.get("Content-Length") or 0))
            try:
                if url.path == "/frame":
                    desk.add_frame(data)
                elif url.path == "/save":
                    name = parse_qs(url.query).get("name", [""])[0]
                    if not re.fullmatch(r"[\w-]+\.(png|jpg|wav)", name):
                        return self._answer(400)
                    (desk.out / name).write_bytes(data)
                elif url.path == "/note":  # how far a slow computer has come
                    print(f"  studio: {data.decode('utf-8', 'replace')[:200]}", flush=True)
                elif url.path == "/done":
                    desk.done.set()
                elif url.path == "/failed":
                    desk.failed = data.decode("utf-8", "replace")[:2000]
                    desk.done.set()
                else:
                    return self._answer(404)
            except Exception as error:  # noqa: BLE001
                desk.failed = f"{type(error).__name__}: {error}"
                desk.done.set()
                return self._answer(500)
            return self._answer(200)

        def log_message(self, *_):
            pass

    return Handler


def find_file(work: Path, name: str) -> Path | None:
    """The story and its voices come from the work folder, everything else from the studio; nothing outside them."""
    name = name.lstrip("/") or "daily.html"
    folder = work if name == "daily.json" or name.startswith("voice/") else STUDIO
    path = (folder / name).resolve()
    return path if path.is_relative_to(folder.resolve()) and path.is_file() else None


def play(query: str, desk: Desk, longest: int) -> None:
    """Opens the studio page and waits until it says it is done."""
    chrome = next(filter(None, map(shutil.which, CHROMES)), None)
    if not chrome:
        raise RuntimeError("Chrome was not found")
    server = ThreadingHTTPServer(("127.0.0.1", 0), _handler(desk))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    started = time.monotonic()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        browser = subprocess.Popen([
            chrome, "--headless=new", "--no-sandbox", "--no-first-run", "--disable-dev-shm-usage", "--mute-audio",
            "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
            "--window-size=600,900", f"--user-data-dir={profile}",
            f"http://127.0.0.1:{server.server_address[1]}/daily.html?{query}"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            while not desk.done.wait(2):
                now = time.monotonic()
                if browser.poll() is not None:
                    raise RuntimeError(f"Chrome closed by itself after {desk.frames} pictures")
                if now - desk.last > (STUCK_AFTER if desk.frames else FIRST_AFTER) or now - started > longest:
                    raise RuntimeError(f"The studio stopped answering after {desk.frames} pictures")
        finally:
            browser.terminate()
            try:
                browser.wait(timeout=20)
            except subprocess.TimeoutExpired:
                browser.kill()
            server.shutdown()
    if desk.failed:
        raise RuntimeError(f"The studio reported a problem: {desk.failed}")


def _twice(job) -> None:
    """A browser that hangs or crashes gets one fresh start."""
    try:
        job()
    except RuntimeError as error:
        print(f"{error}; starting again once")
        job()


def is_long(work: Path) -> bool:
    story = work / "daily.json"
    return story.is_file() and bool(json.loads(story.read_text(encoding="utf-8")).get("long"))


def draw(work: Path, part: int, of: int, out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)

    def job():
        video, started = out / f"part-{part:02d}.mp4", time.monotonic()
        desk = Desk(work, out, video)
        try:
            play(f"job=frames&part={part}&of={of}", desk, longest=110 * 60 if is_long(work) else 50 * 60)
        finally:
            desk.close()
        seconds = time.monotonic() - started
        print(f"Part {part + 1} of {of}: {desk.frames} pictures in {seconds:.0f}s "
              f"({seconds / max(1, desk.frames):.2f}s each)")
        if not desk.frames:
            raise RuntimeError("No pictures were drawn")

    _twice(job)


def sound(work: Path, out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)

    def job():
        play("job=sound", Desk(work, out, None), longest=40 * 60 if is_long(work) else 15 * 60)
        if not (out / "sound.wav").is_file():
            raise RuntimeError("No sound was made")

    _twice(job)
    print(f"Sound made: {(out / 'sound.wav').stat().st_size / 1e6:.1f} MB")
    cover(work, out)


def cover(work: Path, out: Path) -> None:
    """The thumbnail (studio/cover.js), drawn from the same story as the video. Without it a picture of the video is used."""
    try:
        play("job=cover", Desk(work, out, None), longest=FIRST_AFTER)
        print(f"Thumbnail drawn: {(out / 'cover.jpg').stat().st_size / 1e6:.1f} MB")
    except Exception as error:  # noqa: BLE001  a missing thumbnail never costs the day's video
        print(f"Thumbnail not drawn: {error}")


# ---------- joining and checking ----------
def _run(*command: str) -> str:
    result = subprocess.run(command, capture_output=True, text=True, check=False)
    if result.returncode:
        raise RuntimeError(f"{command[0]} failed: {result.stderr.strip()[-800:]}")
    return result.stdout + result.stderr


def join(parts: Path, video: Path) -> None:
    pieces = sorted(parts.glob("part-*.mp4"))
    numbers = [int(piece.stem.split("-")[1]) for piece in pieces]
    if not pieces or numbers != list(range(len(pieces))):
        raise RuntimeError(f"Picture parts are missing: only {numbers} arrived")
    listing = parts / "parts.txt"
    listing.write_text("".join(f"file '{piece.resolve().as_posix()}'\n" for piece in pieces), encoding="utf-8")
    video.parent.mkdir(parents=True, exist_ok=True)
    _run("ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(listing), "-i",
         str(parts / "sound.wav"), "-map", "0:v", "-map", "1:a", "-r", str(config.FPS), "-c:v", "libx264", "-preset",
         "medium", "-crf", "19", "-maxrate", "14M", "-bufsize", "28M", "-pix_fmt", "yuv420p", "-colorspace", "bt709",
         "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-c:a", "aac", "-b:a", "192k",
         "-ar", "48000", "-shortest", "-movflags", "+faststart", str(video))


def faults(probe: dict, log: str, limits=config.SOCIETY_SECONDS, size=SHORT) -> list[str]:
    """What is wrong with a finished video, from ffprobe's numbers and ffmpeg's black, silence and loudness filters."""
    streams = {stream["codec_type"]: stream for stream in probe["streams"]}
    picture, issues = streams.get("video", {}), []
    if "audio" not in streams or (picture.get("width"), picture.get("height")) != tuple(size):
        issues.append(f"wrong size or no sound: {picture.get('width')}x{picture.get('height')}")
    seconds = float(probe["format"]["duration"])
    if not limits[0] <= seconds <= limits[1]:
        issues.append(f"{seconds:.0f} seconds long")
    lengths = [float(stream["duration"]) for stream in streams.values() if stream.get("duration")]
    if len(lengths) == 2 and abs(lengths[0] - lengths[1]) > .4:
        issues.append(f"picture and sound differ by {abs(lengths[0] - lengths[1]):.1f}s")
    black = sum(float(value) for value in re.findall(r"black_duration:([\d.]+)", log))
    if black > .5:
        issues.append(f"{black:.1f}s of black pictures")
    if any(float(value) > 2 for value in re.findall(r"silence_duration: ([\d.]+)", log)):
        issues.append("a long silence")
    if "freeze_start" in log:
        issues.append("the picture stands still for more than two seconds")
    loudness = re.search(r"mean_volume: (-?[\d.]+) dB", log)
    if not loudness or not -26 <= float(loudness[1]) <= -9:
        issues.append(f"loudness {loudness[1] if loudness else 'unknown'} dB")
    return issues


def good_cover(path: Path, size=SHORT) -> bool:
    """A real picture in the format of the video, small enough for YouTube (2 MB)."""
    from PIL import Image

    try:
        with Image.open(path) as image:
            image.load()
            return image.format == "JPEG" and image.size == tuple(size) and path.stat().st_size < 2_000_000
    except OSError:
        return False


def check(video: Path, limits=config.SOCIETY_SECONDS, size=SHORT) -> float:
    probe = json.loads(_run("ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(video)))
    log = _run("ffmpeg", "-hide_banner", "-nostats", "-i", str(video), "-vf", "blackdetect=d=0.2:pix_th=0.06,freezedetect=n=-60dB:d=2.5", "-af",
               "silencedetect=n=-45dB:d=1,volumedetect", "-f", "null", "-")
    issues = faults(probe, log, limits, size)
    if issues:
        raise RuntimeError("The finished video failed its checks: " + "; ".join(issues))
    return float(probe["format"]["duration"])


# ---------- the three jobs ----------
def sample(name: str) -> dict:
    if not re.fullmatch(r"[\w-]+", name):
        raise ValueError(f"Not a sample name: {name}")
    story = json.loads((STUDIO / "samples" / f"{name}.json").read_text(encoding="utf-8"))
    if "teaser_of" in story:  # a Short made of the best moments of a long episode: the same people and lines
        whole = {key: value for key, value in sample(story["teaser_of"]).items() if key not in ("long", "size", "public")}
        story = {**whole, **story}
    return story


def recorded(story: dict, earlier: Path, work: Path) -> dict:
    """The story with the finished recordings of an earlier run, so that nothing has to be spoken again."""
    lines = json.loads((earlier / "daily.json").read_text(encoding="utf-8"))["lines"]
    if [(line["id"], line["voice"]) for line in lines] != [(line["id"], line["voice"]) for line in story["lines"]]:
        raise ValueError("The earlier recordings belong to another story")
    shutil.copytree(earlier / "voice", work / "voice", dirs_exist_ok=True)
    return {**story, "lines": lines}


def save(work: Path, story: dict) -> None:
    (work / "daily.json").write_text(json.dumps(story, ensure_ascii=False, indent=2), encoding="utf-8")
    print("\n".join(f"  {line['who']}: {line['text']}" for line in story["lines"]))


def write(work: Path, kind: str = "", dry_run: bool = False, earlier: Path | None = None) -> None:
    import requests

    from . import dub, society, strategy
    from . import youtube as youtube_api
    from .run import USER_AGENT, track

    if kind.startswith("sample:"):  # a story saved in studio/samples, only to look at
        if not dry_run:
            raise ValueError("A saved sample can only be made as a trial")
        story = sample(kind.removeprefix("sample:"))
        work.mkdir(parents=True, exist_ok=True)
        save(work, recorded(story, earlier, work) if earlier else dub.perform(story, work / "voice"))
        return
    if kind == "kidtrip":  # a test day of the children's road trip, only to look at
        from . import kidtrip

        if not dry_run:
            raise ValueError("The road trip has its own workflow, kids-trip.yml")
        kidtrip.write(work, True)
        return
    moment, entries = history.now(), history.load()
    session = requests.Session()
    session.headers["User-Agent"] = USER_AGENT
    youtube = youtube_api.service()
    youtube_api.check_channel(youtube)
    if dry_run:  # a trial leaves the channel's records alone
        plan = strategy.load()
    else:
        track(youtube, entries, moment)
        plan = strategy.review_if_due(session, youtube, entries, moment)
    story = society.create(session, youtube, entries, plan, kind=kind)
    save(work, dub.perform(story, work / "voice"))


def finish(work: Path, parts: Path, video: Path, thumb: Path) -> dict:
    """Joins the parts and checks everything about the video; raises if anything is wrong."""
    from . import qc

    story = json.loads((work / "daily.json").read_text(encoding="utf-8"))
    join(parts, video)
    size = story.get("size", SHORT)
    seconds = check(video, story.get("seconds", config.SOCIETY_SECONDS), size)
    _run("ffmpeg", "-y", "-loglevel", "error", "-ss", str(story.get("thumb", 1.4)), "-i", str(video), "-frames:v", "1", "-q:v", "3", str(thumb))
    saved = video.with_suffix(".json")
    saved.write_text(json.dumps(story, ensure_ascii=False, indent=2), encoding="utf-8")
    drawn = parts / "cover.jpg"
    drawn = drawn if good_cover(drawn, size) else None
    story["qc"] = qc.review(video, story, seconds, drawn)
    if drawn and story["qc"].get("pictures", {}).get("cover_fits", True):
        shutil.copyfile(drawn, thumb)
        print("Thumbnail: drawn for this video")
    else:
        print("Thumbnail: a picture of the video")
    saved.write_text(json.dumps(story, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Finished {video.name} ({seconds:.1f}s, {video.stat().st_size / 1e6:.0f} MB): {story['title']}")
    return story


def post(work: Path, parts: Path, upload: bool) -> None:
    moment = history.now()
    video = config.OUTPUT_DIR / f"cartoon-{moment:%Y%m%d-%H%M}.mp4"
    thumb = video.with_name(video.stem + "-thumb.jpg")
    story = finish(work, parts, video, thumb)
    if upload:
        send(story, video, thumb, moment)


def approved(folder: Path, name: str) -> None:
    """Uploads exactly the trial video the user has seen and said yes to (never a newly made copy), with the title, the
    description and the tags of its saved story."""
    story = {**json.loads((folder / "trial.json").read_text(encoding="utf-8")), **sample(name)}
    video, thumb = folder / "trial.mp4", folder / "trial-thumb.jpg"
    size = story.get("size", SHORT)
    check(video, story.get("seconds", config.SOCIETY_SECONDS), size)
    if not good_cover(thumb, size):
        raise RuntimeError("The thumbnail is missing or broken")
    if story.get("public"):  # extra videos have their own time: long episodes and their teasers
        send_long(name, story, video, thumb)
    else:
        send(story, video, thumb, history.now())


def send_long(name: str, story: dict, video: Path, thumb: Path) -> None:
    """Uploads a long episode (or its teaser) for the public time in its saved story. It has its own record (state/long.json), so the
    day's two Shorts go on as always, and the same episode is never posted twice."""
    from . import qc
    from . import youtube as youtube_api

    record = config.HISTORY_FILE.with_name("long.json")
    done = json.loads(record.read_text(encoding="utf-8")) if record.exists() else {}
    if name in done:
        print(f"Already uploaded: https://www.youtube.com/watch?v={done[name]['video_id']}")
        return
    publish_at = datetime.fromisoformat(story["public"])
    if publish_at - history.now() < timedelta(minutes=20):
        raise RuntimeError(f"Its public time is over or too close: {story['public']}")
    youtube = youtube_api.service()
    youtube_api.check_channel(youtube)
    body = youtube_api.build_body(story, publish_at)
    qc.words(body["snippet"])
    video_id = youtube_api.upload(youtube, story, video, body=body)
    done[name] = {"video_id": video_id, "public": story["public"], "title": story["title"]}
    record.write_text(json.dumps(done, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Uploaded: https://www.youtube.com/watch?v={video_id} (private until {publish_at:%d %b %I:%M %p} India time)")
    youtube_api.set_thumbnail(youtube, video_id, thumb)


def send(story: dict, video: Path, thumb: Path, moment) -> None:
    from . import qc
    from . import youtube as youtube_api

    entries = history.load()
    allowed, reason = history.can_upload(entries, moment)
    if not allowed:  # another run was faster
        print(f"Not uploaded: {reason}")
        return
    youtube = youtube_api.service()
    youtube_api.check_channel(youtube)
    publish_at = youtube_api.go_live_time(history.now(), history.public_times(entries))
    qc.words(youtube_api.build_body(story, publish_at)["snippet"])
    video_id = youtube_api.upload(youtube, story, video, publish_at)
    history.record(entries, moment, story, video_id, public=publish_at)
    print(f"Uploaded: https://www.youtube.com/shorts/{video_id}"
          + (f" (private until it goes public at {publish_at:%d %b %I:%M %p} India time)" if publish_at else ""))
    youtube_api.set_thumbnail(youtube, video_id, thumb)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Make one 3D society Short")
    steps = parser.add_subparsers(dest="step", required=True)
    one = steps.add_parser("write")
    one.add_argument("work", type=Path)
    one.add_argument("--kind", default="")
    one.add_argument("--trial", action="store_true")
    one.add_argument("--voices", type=Path, help="folder of an earlier run whose recordings are used again")
    two = steps.add_parser("draw")
    two.add_argument("work", type=Path)
    two.add_argument("part", type=int)
    two.add_argument("of", type=int)
    two.add_argument("out", type=Path)
    three = steps.add_parser("sound")
    three.add_argument("work", type=Path)
    three.add_argument("out", type=Path)
    four = steps.add_parser("post")
    four.add_argument("work", type=Path)
    four.add_argument("parts", type=Path)
    four.add_argument("--upload", action="store_true")
    five = steps.add_parser("voice")
    five.add_argument("work", type=Path)
    six = steps.add_parser("finish")
    for name in ("work", "parts", "out"):
        six.add_argument(name, type=Path)
    seven = steps.add_parser("approved")
    seven.add_argument("folder", type=Path)
    seven.add_argument("name")
    args = parser.parse_args(argv)
    if args.step == "approved":
        approved(args.folder, args.name)
    elif args.step == "write":
        write(args.work, args.kind, args.trial, args.voices)
    elif args.step == "draw":
        draw(args.work, args.part, args.of, args.out)
    elif args.step == "sound":
        sound(args.work, args.out)
    elif args.step == "voice":
        from . import dub

        save(args.work, dub.perform(json.loads((args.work / "daily.json").read_text(encoding="utf-8")), args.work / "voice"))
    elif args.step == "finish":
        args.out.mkdir(parents=True, exist_ok=True)
        finish(args.work, args.parts, args.out / "video.mp4", args.out / "thumb.jpg")
    else:
        post(args.work, args.parts, args.upload)
    return 0


if __name__ == "__main__":
    sys.exit(main())
