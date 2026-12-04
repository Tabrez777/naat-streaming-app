export const DEFAULT_SITE_UPDATES = [
  {
    id: 'site-update-settings-v2',
    title: 'Interactive Settings & Audio Engine',
    description:
      'Crossfade, Gapless Playback, Autoplay, Equalizer Presets, Volume Normalization, Private Session, and real Storage controls are now live.',
    changeType: 'feature',
    actionPath: '/settings',
    actionLabel: 'Open Settings',
    createdAt: '2026-12-03T10:30:00.000Z',
  },
  {
    id: 'site-update-notifications-v2',
    title: 'Live Notifications for Naats & Site Changes',
    description:
      'Stay updated with newly uploaded Naats, Qawwalis, Tilawats, and platform improvements in a fully responsive notification center.',
    changeType: 'improvement',
    actionPath: '/',
    actionLabel: 'Explore Home',
    createdAt: '2026-12-02T14:00:00.000Z',
  },
  {
    id: 'site-update-themes-v1',
    title: 'Dark, Light & Pure OLED Themes',
    description:
      'Switch smoothly between Dark, Light, and battery-saving pure OLED modes from Settings.',
    changeType: 'feature',
    actionPath: '/settings',
    actionLabel: 'Choose Theme',
    createdAt: '2026-12-01T10:00:00.000Z',
  },
];

export function parseTimestamp(value) {
  if (!value) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value?.toDate === 'function') {
    return value.toDate().getTime();
  }
  if (typeof value?.seconds === 'number') {
    return value.seconds * 1000;
  }
  const parsed = Date.parse(String(value));
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function formatRelativeTime(value) {
  const ts = parseTimestamp(value);
  if (!ts) return 'Recently';
  const diffMs = Date.now() - ts;
  if (diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function mergeSiteUpdates(remoteUpdates = []) {
  const seen = new Set();
  const combined = [];
  for (const item of [...remoteUpdates, ...DEFAULT_SITE_UPDATES]) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    combined.push(item);
  }
  return combined.sort((a, b) => parseTimestamp(b.createdAt) - parseTimestamp(a.createdAt));
}
