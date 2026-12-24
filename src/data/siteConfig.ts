export const SITE_CONFIG = {
  title: 'SOL SECTOR // LAW MAO MAO dasnakeallliu',
  shortCallsign: 'SOL-001',
  registry: 'LCARS 47634.4',
  subtitle: 'ASTROMETRICS NAVIGATION INTERFACE',
  ownerHandle: 'COMMANDER',
  githubUsername: 'dasnakeallliu',
  githubUrl: 'https://github.com/dasnakeallliu',
  defaultAudioMuted: true,
} as const;

export function computeStardate(date = new Date()): string {
  const year = date.getFullYear();
  const startOfYear = new Date(year, 0, 1).getTime();
  const endOfYear = new Date(year + 1, 0, 1).getTime();
  const fraction = (date.getTime() - startOfYear) / (endOfYear - startOfYear);
  const stardate = (year - 2000) * 1000 + fraction * 1000;
  return stardate.toFixed(1);
}
