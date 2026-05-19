import { format, isToday, isYesterday, differenceInMinutes } from 'date-fns';

/**
 * Format a timestamp for chat list display
 */
export function formatChatTime(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  
  if (isToday(date)) {
    return format(date, 'hh:mm a');
  }
  if (isYesterday(date)) {
    return 'Yesterday';
  }
  return format(date, 'dd/MM/yy');
}

/**
 * Format a timestamp for message display
 */
export function formatMessageTime(dateStr) {
  if (!dateStr) return '';
  return format(new Date(dateStr), 'hh:mm a');
}

/**
 * Format last seen time
 */
export function formatLastSeen(dateStr) {
  if (!dateStr) return 'a while ago';
  const date = new Date(dateStr);
  const mins = differenceInMinutes(new Date(), date);

  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (isToday(date)) return `today at ${format(date, 'hh:mm a')}`;
  if (isYesterday(date)) return `yesterday at ${format(date, 'hh:mm a')}`;
  return format(date, 'dd MMM, hh:mm a');
}

/**
 * Get initials from a name
 */
export function getInitials(name) {
  if (!name) return '?';
  return name
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

/**
 * Format phone number for display
 */
export function formatPhone(phone) {
  if (!phone) return '';
  // Simple formatting - add spaces
  if (phone.length === 10) {
    return `${phone.slice(0, 5)} ${phone.slice(5)}`;
  }
  if (phone.startsWith('+91') && phone.length === 13) {
    return `+91 ${phone.slice(3, 8)} ${phone.slice(8)}`;
  }
  return phone;
}

/**
 * Truncate text
 */
export function truncate(text, len = 40) {
  if (!text) return '';
  return text.length > len ? text.slice(0, len) + '...' : text;
}

/**
 * Generate a random gradient color pair
 */
const gradientPairs = [
  ['#00D26A', '#00BCD4'],
  ['#7C4DFF', '#E040FB'],
  ['#FF6D00', '#FF4081'],
  ['#2196F3', '#00BCD4'],
  ['#FF4081', '#7C4DFF'],
  ['#00BCD4', '#00D26A'],
  ['#E040FB', '#FF4081'],
  ['#FF9800', '#F44336'],
];

export function getRandomGradient(seed) {
  if (!seed) return gradientPairs[0];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return gradientPairs[Math.abs(hash) % gradientPairs.length];
}

/**
 * Format file size
 */
export function formatFileSize(bytes) {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

/**
 * Format voice note duration
 */
export function formatDuration(ms) {
  if (!ms) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, '0')}`;
}
