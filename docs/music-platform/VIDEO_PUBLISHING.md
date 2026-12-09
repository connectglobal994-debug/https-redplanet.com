# Red Planet Music Video Publishing

## Red Planet delivery path

1. Artist uploads a video through the Music Studio.
2. The source master is stored in the private `rp-music-video-private` bucket under the artist's user ID and release project.
3. Staff review the private preview and mark the video `approved`.
4. An administrator/editor chooses `public` or `unlisted` and publishes from the Music Video review desk.
5. The publisher verifies the source ownership, release project, size and MIME type, then copies the source into `rp-music-video-public`.
6. The public delivery object is checked, then the database row is marked `published` with its delivery path and public artist display snapshot.
7. `GET /api/music/videos` lists public videos. `GET /api/music/videos?videoId=<uuid>` resolves a public or unlisted video link.

The original source remains in the private bucket. A failed catalogue update attempts to remove the copied public object.

## Storage and database boundaries

- Public reads are limited to video rows with `status='published'` and `visibility in ('public','unlisted')`.
- Anonymous access is column-granted to the fields required for playback and attribution. Private source paths, owner user IDs, moderation notes and staff review metadata are not exposed.
- Only administrator/platform owner/editor roles can copy into, update or remove objects from the public delivery bucket.
- The public bucket is CDN-backed MP4/WebM/MOV object delivery. This is Red Planet-hosted on-demand playback, not adaptive HLS/DASH transcoding.
- Unlisted delivery is share-link based. Anyone who obtains the object URL can play it; it should not be used for confidential material.

## YouTube connection status

Direct YouTube uploads are not enabled yet. No Google/YouTube OAuth client credentials or Music OAuth encryption key are configured in the Preview project.

The intended integration uses the user's own YouTube channel authorization, not a shared password. Google requires OAuth 2.0 for video uploads. The narrow upload scope is `https://www.googleapis.com/auth/youtube.upload`. Uploads should use YouTube's resumable upload flow, record the returned YouTube video ID, and poll the video processing state before marking external delivery complete.

Required Google Cloud setup:
- Enable YouTube Data API v3.
- Configure the OAuth consent screen and authorized redirect URI.
- Create a Web application OAuth client.
- Set server-side environment variables for client ID, client secret and redirect URL.
- Configure an application encryption key for long-lived refresh-token storage.
- Complete an owner-authorized channel connection and verify a private test upload before enabling artist-facing YouTube delivery.

Do not reuse Spotify/Apple Music credentials for YouTube. Do not publish a video externally until the user explicitly chooses the destination and privacy state.

## Environment scope

The `feat/red-planet-music-platform` Vercel Preview branch is configured to use the Development Supabase URL and publishable key only. Production environment variables and Production Supabase were not changed.

The public video bucket and publication migrations are applied to Development. Production promotion remains blocked pending Preview end-to-end testing and review.
