import fs from 'node:fs';
import path from 'node:path';

interface CoverSpec {
  filename: string;
  title: string;
  author: string;
  bg1: string;
  bg2: string;
  accent: string;
  badge: string;
}

const COVERS: CoverSpec[] = [
  { filename: 'otkan-kunlar.svg', title: "O'tkan kunlar", author: 'Abdulla Qodiriy', bg1: '#5B0B14', bg2: '#2B0409', accent: '#E4BD5A', badge: 'KLASSIKA' },
  { filename: 'ufq.svg', title: 'Ufq', author: 'Said Ahmad', bg1: '#16302B', bg2: '#0B1917', accent: '#E4BD5A', badge: 'ROMAN' },
  { filename: 'atomic-habits.svg', title: 'Atom odatlar', author: 'James Clear', bg1: '#1F2937', bg2: '#0F172A', accent: '#F59E0B', badge: 'BESTSELLER' },
  { filename: 'boy-ota.svg', title: 'Boy ota, kambagʻal ota', author: 'Robert Kiyosaki', bg1: '#3B0764', bg2: '#1E0436', accent: '#FACC15', badge: 'BIZNES' },
  { filename: 'sapiens.svg', title: 'Sapiens', author: 'Yuval Noah Harari', bg1: '#7C2D12', bg2: '#431407', accent: '#FDE047', badge: 'ILMIY' },
  { filename: 'master-margarita.svg', title: 'Мастер и Маргарита', author: 'Михаил Булгаков', bg1: '#450A0A', bg2: '#1C0303', accent: '#D4AF37', badge: 'КЛАССИКА' },
  { filename: 'prestuplenie.svg', title: 'Преступление и наказание', author: 'Ф. Достоевский', bg1: '#1E293B', bg2: '#090D16', accent: '#E2B857', badge: 'РОМАН' },
  { filename: 'clean-code.svg', title: 'Clean Code', author: 'Robert C. Martin', bg1: '#0F172A', bg2: '#020617', accent: '#38BDF8', badge: 'IT & CODE' },
  { filename: 'kichkina-shahzoda.svg', title: 'Kichkina shahzoda', author: 'A. de Sent-Ekzyuperi', bg1: '#1E3A8A', bg2: '#0F172A', accent: '#FDE047', badge: 'BOLALAR' },
  { filename: 'temur-tuzuklari.svg', title: 'Temur tuzuklari', author: 'Amir Temur', bg1: '#6B0F1A', bg2: '#33050B', accent: '#F3D578', badge: 'TARIX' },
  { filename: 'psixologiya-vliyaniya.svg', title: 'Психология влияния', author: 'Роберт Чалдини', bg1: '#312E81', bg2: '#1E1B4B', accent: '#FCD34D', badge: 'ПСИХОЛОГИЯ' },
  { filename: 'alximik.svg', title: 'Alximik', author: 'Paulo Koelyo', bg1: '#78350F', bg2: '#451A03', accent: '#FDE68A', badge: 'FALSAFA' },
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function splitTitle(title: string): [string, string] {
  if (title.length <= 15) return [title, ''];
  const words = title.split(' ');
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

export function ensureSeedCovers(uploadsDir: string): void {
  const coversDir = path.join(uploadsDir, 'covers');
  fs.mkdirSync(coversDir, { recursive: true });

  for (const c of COVERS) {
    const target = path.join(coversDir, c.filename);
    if (fs.existsSync(target)) continue;

    const [line1, line2] = splitTitle(c.title);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c.bg1}"/>
      <stop offset="100%" stop-color="${c.bg2}"/>
    </linearGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${c.accent}"/>
      <stop offset="50%" stop-color="#FFF3C4"/>
      <stop offset="100%" stop-color="${c.accent}"/>
    </linearGradient>
  </defs>
  <rect width="420" height="580" fill="url(#bg)"/>
  <rect x="0" y="0" width="22" height="580" fill="#000000" opacity="0.28"/>
  <rect x="22" y="0" width="2" height="580" fill="${c.accent}" opacity="0.45"/>
  <rect x="34" y="24" width="362" height="532" rx="10" fill="none" stroke="url(#gold)" stroke-width="2" opacity="0.7"/>
  <rect x="42" y="32" width="346" height="516" rx="6" fill="none" stroke="${c.accent}" stroke-width="0.8" opacity="0.35"/>
  <rect x="135" y="58" width="150" height="28" rx="14" fill="${c.accent}" opacity="0.18" stroke="${c.accent}" stroke-width="1"/>
  <text x="210" y="77" text-anchor="middle" font-family="Georgia, serif" font-size="12" font-weight="bold" letter-spacing="2.5" fill="${c.accent}">${escapeXml(c.badge)}</text>
  <circle cx="210" cy="200" r="68" fill="${c.accent}" opacity="0.08"/>
  <circle cx="210" cy="200" r="52" fill="none" stroke="url(#gold)" stroke-width="1.5" opacity="0.6"/>
  <path d="M180 185 Q210 170 210 218 Q210 170 240 185 L240 225 Q210 212 210 232 Q210 212 180 225 Z" fill="none" stroke="url(#gold)" stroke-width="2.5" stroke-linejoin="round"/>
  <text x="210" y="330" text-anchor="middle" font-family="Georgia, serif" font-size="30" font-weight="bold" fill="#FFFDF7">${escapeXml(line1)}</text>
  ${line2 ? `<text x="210" y="370" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-weight="bold" fill="#FFFDF7">${escapeXml(line2)}</text>` : ''}
  <line x1="120" y1="408" x2="300" y2="408" stroke="url(#gold)" stroke-width="1.5" opacity="0.8"/>
  <text x="210" y="446" text-anchor="middle" font-family="system-ui, sans-serif" font-size="17" letter-spacing="1" fill="${c.accent}">${escapeXml(c.author)}</text>
  <text x="210" y="522" text-anchor="middle" font-family="Georgia, serif" font-size="13" letter-spacing="4" fill="${c.accent}" opacity="0.75">LADONIS EDITIONS</text>
</svg>`;
    fs.writeFileSync(target, svg, 'utf8');
  }
}
