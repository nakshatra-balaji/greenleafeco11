import Svg, { Circle, Path } from 'react-native-svg';
import { Platform } from 'react-native';

// The SVG web renderer forwards native accessibility props to the DOM.
const decorativeProps = Platform.OS === 'web'
  ? { 'aria-hidden': true as const, focusable: false }
  : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

export type PracticeIconName = 'soil' | 'cover' | 'leaf' | 'water' | 'flower' | 'community' | 'home' | 'badge' | 'settings' | 'shield' | 'check' | 'clock' | 'scan' | 'lock' | 'reset' | 'warning' | 'calendar' | 'verified badge';
const paths: Record<PracticeIconName, string> = {
  calendar: 'M4 5h16v16H4Z M8 2v6 M16 2v6 M4 10h16 M8 14h1 M12 14h1 M16 14h1 M8 18h1 M12 18h1',
  soil: 'M12 21V10 M12 15C4 16 3 10 3 7c6-1 9 2 9 6 M12 10c0-6 4-8 9-7 0 5-3 8-9 7 M5 21h14',
  cover: 'M5 21 19 3 M8 17c-6-1-5-5-4-6 4 0 6 2 4 6 M12 12c-5-1-5-5-4-6 4 0 6 2 4 6 M16 7c-3-2-2-5 0-6 3 2 3 4 0 6 M10 17c1-5 5-6 7-4-1 4-4 5-7 4 M14 12c1-5 5-6 7-4-1 4-4 5-7 4',
  leaf: 'M3 21c1-8 8-6 14-14 M5 17C-1 5 14 11 20 2c5 15-3 20-15 15',
  water: 'M12 2c0 6-8 8-8 14a8 8 0 0 0 16 0c0-4-3-6-4-8 M12 10c0 3-4 4-4 7a4 4 0 0 0 4 4',
  flower: 'M12 21v-8 M7 18l5 3 5-3 M12 5c-5-8-10 2-4 4-8 2-1 10 4 4 5 6 12-2 4-4 6-2 1-12-4-4Z',
  community: 'M16 21v-4c0-4-12-4-12 0v4 M20 21v-4c0-2-1-3-3-4 M18 3c5 1 5 7 0 8 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  home: 'M3 10 12 2l9 8v11h-6v-8H9v8H3Z',
  badge: 'M8.5 13.5 7 22l5-3 5 3-1.5-8.5 M18 8.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0',
  settings: [
    'M10.4 2h3.2a1 1 0 0 1 1 .8l.4 2a8 8 0 0 1 1.8 1l1.9-.6a1 1 0 0 1 1.2.5l1.6 2.8a1 1 0 0 1-.2 1.3l-1.5 1.3a8 8 0 0 1 0 1.8l1.5 1.3a1 1 0 0 1 .2 1.3l-1.6 2.8a1 1 0 0 1-1.2.5l-1.9-.6a8 8 0 0 1-1.8 1l-.4 2a1 1 0 0 1-1 .8h-3.2a1 1 0 0 1-1-.8l-.4-2a8 8 0 0 1-1.8-1l-1.9.6a1 1 0 0 1-1.2-.5l-1.6-2.8a1 1 0 0 1 .2-1.3l1.5-1.3a8 8 0 0 1 0-1.8L2.7 9.8a1 1 0 0 1-.2-1.3l1.6-2.8a1 1 0 0 1 1.2-.5l1.9.6a8 8 0 0 1 1.8-1l.4-2a1 1 0 0 1 1-.8Z',
    'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  ].join(' '),
  'verified badge': 'M9 12l2 2 4-4 M9 5a3 3 0 0 1 6 0 3 3 0 0 1 4 4 3 3 0 0 1 0 6 3 3 0 0 1-4 4 3 3 0 0 1-6 0 3 3 0 0 1-4-4 3 3 0 0 1 0-6 3 3 0 0 1 4-4Z',
  shield: 'M12 2c3 3 6 3 8 4v7c0 5-5 8-8 9-3-1-8-4-8-9V6c2-1 5-1 8-4Z M8 12l3 3 5-6',
  check: 'm5 12 5 5L21 6',
  clock: 'M12 6v7h5 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  scan: 'M3 8V3h5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5 M9 9h6v6H9Z',
  lock: 'M8 10V6a4 4 0 0 1 8 0v4 M6 10h12v11H6Z M12 14v3',
  warning: 'M12 3 2 21h20L12 3Z M12 9v5 M12 17h.01',
  reset: 'M4 9a9 9 0 1 1 0 7 M4 3v6h6',
};
export function PracticeIcon({ name, color = '#62A12F', size = 24 }: { name: PracticeIconName; color?: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...decorativeProps}><Path d={paths[name]} stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}
export function ProgressRing({ value, total }: { value: number; total: number }) {
  const circumference = 2 * Math.PI * 36;
  return <Svg width={84} height={84} viewBox="0 0 84 84" {...decorativeProps}><Circle cx={42} cy={42} r={36} stroke="#E0E0E0" strokeWidth={6} fill="none" /><Circle cx={42} cy={42} r={36} stroke="#62A12F" strokeWidth={6} fill="none" strokeDasharray={`${circumference * value / total} ${circumference}`} transform="rotate(-90 42 42)" /></Svg>;
}
