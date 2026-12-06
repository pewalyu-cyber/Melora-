import test from 'node:test';
import assert from 'node:assert/strict';
import type { Artist, Album, Playlist, Song } from '../types/music';
import {
  addSongNextInQueue,
  addSongToEndOfQueue,
  clearUpcomingQueue,
  getNextTrackIndex,
  getPreviousAction,
  removeSongFromQueueAt,
  reorderQueueItem,
  setPlayQueue,
  toggleShuffleState,
} from './playerLogic';
import { getActiveLyricIndex, parseLyrics } from './lyricsParser';
import { formatBytes, formatDuration, formatTotalDuration, sanitizeId } from './formatters';
import { addRecentSearch, searchCatalog } from './searchLogic';

function makeSong(id: string, title: string): Song {
  return {
    id,
    title,
    artistId: 'artist-1',
    artistName: 'Test Artist',
    duration: 210,
    audioKey: `melora/audio/${id}.mp3`,
    featured: false,
    trending: false,
    playCount: 0,
    fileSizeBytes: 1024,
    createdBy: 'admin',
  };
}

test('queue stops at end when repeat is off', () => {
  assert.equal(getNextTrackIndex(3, 2, 'off', true), null);
  assert.equal(getNextTrackIndex(3, 1, 'off', true), 2);
});

test('queue loops or repeats one when repeat is enabled', () => {
  assert.equal(getNextTrackIndex(3, 2, 'all', true), 0);
  assert.equal(getNextTrackIndex(3, 1, 'one', true), 1);
  assert.equal(getNextTrackIndex(3, 1, 'one', false), 2);
});

test('previous track restarts after 3 seconds and goes back before 3 seconds', () => {
  assert.deepEqual(getPreviousAction(3, 1, 5.2, 'off'), { type: 'restart' });
  assert.deepEqual(getPreviousAction(3, 1, 1.5, 'off'), { type: 'index', index: 0 });
  assert.deepEqual(getPreviousAction(3, 0, 1.0, 'all'), { type: 'index', index: 2 });
});

test('queue add, remove, reorder, shuffle, and clear upcoming work deterministically', () => {
  const songs = [makeSong('s1', 'One'), makeSong('s2', 'Two'), makeSong('s3', 'Three')];
  let state = setPlayQueue(songs, 0, false, 'off');
  assert.equal(state.queue[state.currentIndex].id, 's1');

  state = addSongNextInQueue(state, makeSong('s4', 'Four'));
  assert.deepEqual(state.queue.map((s) => s.id), ['s1', 's4', 's2', 's3']);

  state = addSongToEndOfQueue(state, makeSong('s5', 'Five'));
  assert.deepEqual(state.queue.map((s) => s.id), ['s1', 's4', 's2', 's3', 's5']);

  state = reorderQueueItem(state, 4, 1);
  assert.deepEqual(state.queue.map((s) => s.id), ['s1', 's5', 's4', 's2', 's3']);

  state = removeSongFromQueueAt(state, 2);
  assert.deepEqual(state.queue.map((s) => s.id), ['s1', 's5', 's2', 's3']);

  state = toggleShuffleState(state);
  assert.equal(state.shuffle, true);
  assert.equal(state.queue[0].id, 's1');

  state = clearUpcomingQueue(state);
  assert.deepEqual(state.queue.map((s) => s.id), ['s1']);
  assert.equal(state.currentIndex, 0);
});

test('lyrics parser supports synced LRC and plain text', () => {
  const synced = parseLyrics('[00:05.50] First line\n[00:12.00] Second line');
  assert.equal(synced.synced, true);
  assert.equal(synced.lines.length, 2);
  assert.equal(getActiveLyricIndex(synced.lines, 4), -1);
  assert.equal(getActiveLyricIndex(synced.lines, 6), 0);
  assert.equal(getActiveLyricIndex(synced.lines, 13), 1);

  const plain = parseLyrics('Line one\nLine two');
  assert.equal(plain.synced, false);
  assert.equal(plain.lines.length, 2);
});

test('formatters and search logic handle edge cases cleanly', () => {
  assert.equal(formatDuration(125), '2:05');
  assert.equal(formatDuration(-5), '0:00');
  assert.equal(formatTotalDuration(3900), '1 hr 5 min');
  assert.equal(formatBytes(1024 * 1024 * 5), '5.0 MB');
  assert.equal(sanitizeId('Midnight Echoes!'), 'midnight-echoes');

  const artist: Artist = {
    id: 'a1',
    name: 'Nocturne',
    featured: true,
    followersCount: 10,
    createdBy: 'admin',
  };
  const album: Album = {
    id: 'al1',
    title: 'Silver Horizon',
    artistId: 'a1',
    artistName: 'Nocturne',
    releaseType: 'album',
    featured: true,
    totalDuration: 420,
    trackCount: 2,
    createdBy: 'admin',
  };
  const playlist: Playlist = {
    id: 'p1',
    title: 'Late Night Focus',
    ownerId: 'u1',
    ownerName: 'User',
    isOfficial: false,
    isRecommended: false,
    isPublic: true,
    songIds: ['s1'],
  };
  const results = searchCatalog('silver', 'all', {
    songs: [makeSong('s1', 'Silver Rain')],
    artists: [artist],
    albums: [album],
    playlists: [playlist],
  });
  assert.equal(results.songs.length, 1);
  assert.equal(results.albums.length, 1);
  assert.equal(results.totalCount, 2);

  const recent = addRecentSearch(['ambient', 'jazz'], 'Ambient');
  assert.deepEqual(recent, ['Ambient', 'jazz']);
});

test('Backblaze B2 key, endpoint, MIME, and file-size validation work safely', async () => {
  const {
    extractB2KeyFromStreamUrl,
    isValidB2Key,
    MAX_AUDIO_BYTES,
    MAX_IMAGE_BYTES,
    normalizeB2Endpoint,
    validateMediaUpload,
  } = await import('./b2Validation');

  assert.equal(isValidB2Key('melora/audio/123-track.mp3'), true);
  assert.equal(isValidB2Key('melora/artwork/cover.webp'), true);
  assert.equal(isValidB2Key('melora/artist/avatar.png'), true);
  assert.equal(isValidB2Key('melora/audio/../../etc/passwd'), false);
  assert.equal(isValidB2Key('other/audio/track.mp3'), false);

  assert.equal(
    normalizeB2Endpoint('s3.us-west-004.backblazeb2.com/'),
    'https://s3.us-west-004.backblazeb2.com',
  );
  assert.equal(
    normalizeB2Endpoint('https://s3.eu-central-003.backblazeb2.com/'),
    'https://s3.eu-central-003.backblazeb2.com',
  );

  assert.equal(
    extractB2KeyFromStreamUrl('/api/stream/melora/audio/123-song.mp3'),
    'melora/audio/123-song.mp3',
  );
  assert.equal(extractB2KeyFromStreamUrl('https://example.com/song.mp3'), null);

  assert.deepEqual(
    validateMediaUpload({
      kind: 'audio',
      fileName: 'track.mp3',
      mimeType: 'application/octet-stream',
      fileSizeBytes: 5 * 1024 * 1024,
    }),
    { ok: true, mimeType: 'audio/mpeg' },
  );
  assert.equal(
    validateMediaUpload({
      kind: 'audio',
      fileName: 'malware.exe',
      mimeType: 'application/x-msdownload',
      fileSizeBytes: 1024,
    }).ok,
    false,
  );
  assert.equal(
    validateMediaUpload({
      kind: 'audio',
      fileName: 'huge.mp3',
      mimeType: 'audio/mpeg',
      fileSizeBytes: MAX_AUDIO_BYTES + 1,
    }).ok,
    false,
  );
  assert.equal(
    validateMediaUpload({
      kind: 'artwork',
      fileName: 'cover.jpg',
      mimeType: 'image/jpeg',
      fileSizeBytes: MAX_IMAGE_BYTES + 1,
    }).ok,
    false,
  );
});
