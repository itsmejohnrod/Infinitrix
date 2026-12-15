import random
from fastapi import APIRouter, Request

FEED_LIMIT = 3

# Put up to 100+ YouTube video IDs here
YOUTUBE_VIDEO_IDS = [
    "jxN45pp6w4U",
    "jNQXAC9IVRw",
    "rFZHOHl-L8A",
    "H_QLiDM7d_4",
    "oKy-7S77nLQ",
    "4YVbQRK4rS0",
    "qQjOysuNk0Y",
    "BSf99CIn6QU",
    "UHqFiZ3iB2M",
    "dGU5_UUalPA",
    "H09PmP5tsy8",
    "_eK26atXTds",
    "8WqYQ1OwxJ4",
    "jpmR0oWvxkQ",
]

YOUTUBE_MUSIC_TRACKS = [
    {"title": "Track 1", "youtube_id": "oDZSUkySHaE", "tag": "YouTube Music • Track"},
    {"title": "Track 2", "youtube_id": "mrV8kK5t0V8", "tag": "YouTube Music • Track"},
    {"title": "Track 3", "youtube_id": "kTJczUoc26U", "tag": "YouTube Music • Track"},
    {"title": "Track 4", "youtube_id": "zr_uoTI8ANE", "tag": "YouTube Music • Track"},
    {"title": "Track 5", "youtube_id": "82-jTNka3uc", "tag": "YouTube Music • Track"},
    {"title": "Track 6", "youtube_id": "Jqs5EaAaueA", "tag": "YouTube Music • Track"},
    {"title": "Track 7", "youtube_id": "hI7_1p7_srI", "tag": "YouTube Music • Track"},
    {"title": "Track 8", "youtube_id": "hXP2fWIJZKA", "tag": "YouTube Music • Track"},
    {"title": "Track 9", "youtube_id": "TUVcZfQe-Kw", "tag": "YouTube Music • Track"},
    {"title": "Track 10", "youtube_id": "fKsETSl_cyU", "tag": "YouTube Music • Track"},
    {"title": "Track 11", "youtube_id": "qFGWZbAZ2Kc", "tag": "YouTube Music • Track"},
    {"title": "Track 12", "youtube_id": "VDdLF1YubI0", "tag": "YouTube Music • Track"},
    {"title": "Track 13", "youtube_id": "CcS1fsuT10M", "tag": "YouTube Music • Track"},
    {"title": "Track 14", "youtube_id": "46ISK1g54Fc", "tag": "YouTube Music • Track"},
    {"title": "Track 15", "youtube_id": "kPa7bsKwL-c", "tag": "YouTube Music • Track"},
    {"title": "Track 16", "youtube_id": "av5JD1dfj_c", "tag": "YouTube Music • Track"},
]

FALLBACK_YOUTUBE_VIDEOS = [
    {"id": f"yt-{i + 1}", "title": f"Video #{i + 1}", "youtube_id": vid_id}
    for i, vid_id in enumerate(YOUTUBE_VIDEO_IDS)
]


def make_media_router(user_dep):
    router = APIRouter()

    @router.get("/api/videos")
    async def list_videos(request: Request):
        user_dep(request)
        pool = [v for v in FALLBACK_YOUTUBE_VIDEOS if v.get("youtube_id")]
        count = min(FEED_LIMIT, len(pool))
        picked = random.sample(pool, count) if count > 0 else []
        return {"videos": picked}

    @router.get("/api/music/random")
    async def get_random_music(request: Request):
        user_dep(request)
        if not YOUTUBE_MUSIC_TRACKS:
            return {"track": None}
        picked = random.choice(YOUTUBE_MUSIC_TRACKS)
        return {"track": picked}

    return router