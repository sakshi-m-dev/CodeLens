import { fileKind } from './fileInfo.js';

const KIND_COLOR = {
  js: '#e6c365',
  jsx: '#73b3ff',
  ts: '#6c9eff',
  tsx: '#6c9eff',
  json: '#d89b6b',
  md: '#9aa0b3',
  css: '#c18bff',
  html: '#e0896b',
  config: '#9aa0b3',
  img: '#d182b3',
  code: '#9aa0b3',
  file: '#7f869b',
};

export function FileIcon({ path, size = 14 }) {
  const kind = fileKind(path);
  const color = KIND_COLOR[kind] ?? KIND_COLOR.file;
  const label = {
    js: 'JS',
    jsx: 'JX',
    ts: 'TS',
    tsx: 'TX',
    json: '{}',
    md: 'M',
    css: '#',
    html: '<>',
    img: '◐',
    config: '⚙',
  }[kind];

  if (label && label !== '◐' && label !== '⚙') {
    return (
      <span
        className="file-icon-badge"
        style={{ color, width: size + 4, height: size + 2, fontSize: Math.max(8, size - 5) }}
        aria-hidden="true"
      >
        {label}
      </span>
    );
  }

  return (
    <svg
      className="file-icon"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke={color}
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9.5 1.75H4.25a1 1 0 0 0-1 1v10.5a1 1 0 0 0 1 1h7.5a1 1 0 0 0 1-1V5.25z" />
      <path d="M9.5 1.75V5.25h3.5" />
    </svg>
  );
}

export function SectionIcon({ kind, size = 15 }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (kind) {
    case 'purpose':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4" />
        </svg>
      );
    case 'how':
      return (
        <svg {...common}>
          <path d="M9 6h11M9 12h11M9 18h11" />
          <circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" />
          <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'connections':
      return (
        <svg {...common}>
          <circle cx="6" cy="6" r="2.5" />
          <circle cx="18" cy="6" r="2.5" />
          <circle cx="12" cy="18" r="2.5" />
          <path d="M8.2 7.2 10.6 15.8M15.8 7.2 13.4 15.8M8.5 6h7" />
        </svg>
      );
    case 'watch':
      return (
        <svg {...common}>
          <path d="M12 3.5 2.8 19.5a1 1 0 0 0 .87 1.5h16.66a1 1 0 0 0 .87-1.5L12 3.5Z" />
          <path d="M12 9.5v4.5M12 17h.01" />
        </svg>
      );
    case 'search':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.8-3.8" />
        </svg>
      );
    case 'sidebar':
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <path d="M9 4v16" />
        </svg>
      );
    case 'folder':
      return (
        <svg {...common}>
          <path d="M3 6.5A2 2 0 0 1 5 4.5h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      );
    case 'spark':
      return (
        <svg {...common}>
          <path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" />
        </svg>
      );
    case 'copy':
      return (
        <svg {...common}>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      );
    case 'reset':
      return (
        <svg {...common}>
          <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <path d="M3 3v5h5" />
        </svg>
      );
    default:
      return null;
  }
}

export function BrandMark({ size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <rect width="24" height="24" rx="7" fill="#6c7bff" fillOpacity="0.16" stroke="#6c7bff" strokeOpacity="0.55" />
      <circle cx="8" cy="12" r="2.2" fill="#6c7bff" />
      <circle cx="16.5" cy="7.5" r="2.2" fill="#4ade80" />
      <circle cx="16.5" cy="16.5" r="2.2" fill="#e6e8ee" />
      <path d="M10.1 10.9 14.4 8.6M10.1 13.1l4.3 2.3" stroke="#9aa0b3" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
