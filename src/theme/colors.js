export const Colors = {
  dark: {
    // ── Backgrounds ──────────────────────────────────────────────
    background:      '#0E0C1E',
    surface:         '#17143A',
    surfaceElevated: '#1F1C4A',
    card:            '#252256',
    cardHover:       '#2C2860',
    glass:           'rgba(167,139,250,0.06)',
    glassStrong:     'rgba(167,139,250,0.12)',

    // ── Primary — Lavender ───────────────────────────────────────
    primary:       '#A78BFA',
    primaryDark:   '#7C5CBF',
    primaryLight:  '#C4B5FD',
    primaryFaded:  'rgba(167,139,250,0.15)',

    // ── Accent ───────────────────────────────────────────────────
    accent:        '#F0ABFC',
    accentLight:   '#F5D0FE',
    accentFaded:   'rgba(240,171,252,0.14)',

    roseGold:      '#F9A8D4',
    champagne:     '#E0D7FF',

    // ── Gradients ────────────────────────────────────────────────
    headerGradient: ['#1A1742', '#252266'],
    gradientStart:  '#A78BFA',
    gradientEnd:    '#818CF8',
    gradientGold:   '#A78BFA',
    gradientPurple: '#7C5CBF',
    gradientPink:   '#EC4899',
    gradientOrange: '#F97316',

    // ── Text ─────────────────────────────────────────────────────
    text:          '#EDE9FF',
    textSecondary: '#A99CCA',
    textTertiary:  '#6B5E9E',
    textInverse:   '#0E0C1E',
    textGold:      '#A78BFA',

    // ── Status ───────────────────────────────────────────────────
    online:  '#4ADE80',
    offline: '#6B5E9E',
    typing:  '#A78BFA',

    // ── Message Bubbles ──────────────────────────────────────────
    bubbleSent:          '#2A1F6E',
    bubbleSentAccent:    '#3D2F8A',
    bubbleSentText:      '#EDE9FF',
    bubbleReceived:      '#17143A',
    bubbleReceivedText:  '#EDE9FF',
    bubbleSentGold:      '#A78BFA',

    // ── Ticks ────────────────────────────────────────────────────
    tickDefault:   '#6B5E9E',
    tickDelivered: '#6B5E9E',
    tickRead:      '#A78BFA',

    // ── UI Elements ──────────────────────────────────────────────
    border:      '#2A2560',
    divider:     '#1C1845',
    inputBg:     '#1F1C4A',
    tabBar:      '#0E0C1E',
    header:      '#17143A',
    overlay:     'rgba(0,0,0,0.85)',
    shine:       'rgba(167,139,250,0.06)',

    // ── Semantic ─────────────────────────────────────────────────
    danger:  '#F43F5E',
    warning: '#F59E0B',
    success: '#4ADE80',
    info:    '#38BDF8',

    shadow:      '#000000',
    placeholder: '#4A4070',
  },

  light: {
    // ── Backgrounds ──────────────────────────────────────────────
    background:      '#F5F0FF',
    surface:         '#FFFFFF',
    surfaceElevated: '#EEE8FF',
    card:            '#FFFFFF',
    cardHover:       '#EDE7F6',
    glass:           'rgba(255,255,255,0.7)',
    glassStrong:     'rgba(255,255,255,0.9)',

    // ── Primary — Lavender ───────────────────────────────────────
    primary:       '#7B5EA7',
    primaryDark:   '#5E3D9E',
    primaryLight:  '#9B7FD4',
    primaryFaded:  'rgba(123,94,167,0.12)',

    // ── Accent ───────────────────────────────────────────────────
    accent:        '#9C27B0',
    accentLight:   '#BA68C8',
    accentFaded:   'rgba(156,39,176,0.1)',

    roseGold:      '#CE93D8',
    champagne:     '#B39DDB',

    // ── Gradients ────────────────────────────────────────────────
    headerGradient: ['#7B5EA7', '#9B7FD4'],
    gradientStart:  '#7B5EA7',
    gradientEnd:    '#9C27B0',
    gradientGold:   '#7B5EA7',
    gradientPurple: '#5E3D9E',
    gradientPink:   '#DB2777',
    gradientOrange: '#EA580C',

    // ── Text ─────────────────────────────────────────────────────
    text:          '#2D1854',
    textSecondary: '#6B5B8E',
    textTertiary:  '#9E92B8',
    textInverse:   '#FFFFFF',
    textGold:      '#7B5EA7',

    // ── Status ───────────────────────────────────────────────────
    online:  '#16A34A',
    offline: '#9E92B8',
    typing:  '#7B5EA7',

    // ── Message Bubbles ──────────────────────────────────────────
    bubbleSent:          '#EDE7F6',
    bubbleSentAccent:    '#D1C4E9',
    bubbleSentText:      '#2D1854',
    bubbleReceived:      '#FFFFFF',
    bubbleReceivedText:  '#2D1854',
    bubbleSentGold:      '#7B5EA7',

    // ── Ticks ────────────────────────────────────────────────────
    tickDefault:   '#9E92B8',
    tickDelivered: '#9E92B8',
    tickRead:      '#7B5EA7',

    // ── UI Elements ──────────────────────────────────────────────
    border:      '#DDD5F5',
    divider:     '#EEE8FF',
    inputBg:     '#F0EBFF',
    tabBar:      '#FFFFFF',
    header:      '#7B5EA7',
    overlay:     'rgba(0,0,0,0.5)',
    shine:       'rgba(123,94,167,0.04)',

    // ── Semantic ─────────────────────────────────────────────────
    danger:  '#E11D48',
    warning: '#D97706',
    success: '#16A34A',
    info:    '#0284C7',

    shadow:      '#2D1854',
    placeholder: '#C4B8DA',
  },
};

export const Gradients = {
  lavender:     ['#A78BFA', '#C4B5FD', '#A78BFA'],
  lavenderDeep: ['#7C5CBF', '#A78BFA'],
  royal:        ['#1A1742', '#252266', '#1A1742'],
  purple:       ['#7C5CBF', '#5E3D9E'],
  midnight:     ['#0E0C1E', '#17143A'],
  header:       ['#1A1742', '#252266'],
  roseViolet:   ['#F9A8D4', '#A78BFA'],
  obsidian:     ['#0E0C1E', '#1F1C4A'],
  chatBubble:   ['#2A1F6E', '#3D2F8A'],
};

export const Spacing = {
  xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32,
};

export const BorderRadius = {
  sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, full: 999,
};

export const FontSizes = {
  xs: 11, sm: 13, md: 15, lg: 17, xl: 20, xxl: 24, xxxl: 32, hero: 40,
};

export const Shadows = {
  lavender: {
    shadowColor: '#A78BFA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  purple: {
    shadowColor: '#7C5CBF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 12,
  },
};
