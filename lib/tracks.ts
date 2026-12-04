import uploadedTrackManifest from '../data/uploaded-tracks.json';
// lib/tracks.ts
//
// Enterprise-Grade Red Planet Music Syndicate & Universal Media Catalog
// Founders: Deblaq & Win | Core Builder & Operations: Deblaq
// Comprehensive master catalog supporting multi-genre acoustic streams (Reggae, Afrobeat,
// Alternative Hip Hop, Electronic Trap, Cinematic Orchestral, Space Ambient), dual audio/video
// playback capabilities, high-frequency metadata telemetry, and global multi-planetary distribution.

export type MediaType = 'audio' | 'video';

export type Track = {
  id: string;
  title: string;
  duration: string; // Display duration, e.g., "3:42"
  description: string;
  audioUrl: string; // Supports MP3, FLAC, WAV, M4A, AAC, OGG
  videoUrl?: string; // Optional high-definition video stream (MP4 / WebM)
  mediaType?: MediaType; // Explicitly toggle between audio player and RedPlanet.tv visualizer
  coverUrl?: string; // Optional album art / visual frame
  artist?: string;
  album?: string; // Used by search and filtering APIs
  genre?: string;
  releaseDate?: string; // ISO format date for chronological sorting
  featured?: boolean;
  streamingStandard?: string; // e.g., "Lossless FLAC" or "HD Video Stream"
};

export const TRACKS: Track[] = [
  {
    id: 'everything',
    title: 'EVERYTHING',
    duration: '3:45',
    description: 'Brazilian funk-influenced, hypnotic hook, built to lock the body before the mind catches up.',
    audioUrl: '/audio/everything-Everything Feat. Ariana Grande.mp3',
    mediaType: 'audio',
    artist: 'Win',
    album: 'Singles',
    genre: 'Alternative Hip Hop / Brazilian Funk',
    releaseDate: '2026-05-01',
    featured: true,
    streamingStandard: 'Uploaded master audio',
  },
  ...((uploadedTrackManifest as unknown as Track[]).map((track) => ({
    ...track,
    mediaType: 'audio' as const,
    streamingStandard: track.streamingStandard || 'Uploaded master audio',
  }))),
];

/* ---------------------------------------------------------
   Syndicate Configuration & Universal Streaming Standard
--------------------------------------------------------- */
export const SYNDICATE_MUSIC_CONFIG = {
  syndicateName: 'Red Planet Music & Media Syndicate',
  founders: 'Deblaq & Win',
  coreBuilder: 'Deblaq',
  primaryContact: 'redplanetcodes@gmail.com',
  whatsappSupport: '+254 794 190 600',
  uploadPortal: '/admin/upload',
  streamingStandard: 'Universal Multi-Format (Audio & HD Video / Lossless Ready)',
  supportedGenres: [
    'Roots Reggae & Dub',
    'Afrobeat & Dancehall',
    'Alternative Hip Hop',
    'Cinematic Space Orchestral',
    'Electronic & Synthwave',
    'Brazilian Funk & Trap',
  ],
  artistIncubationNote:
    'Elevating independent artists across all genres with major-label infrastructure, automated social syndication, and multi-country audio-visual distribution.',
};