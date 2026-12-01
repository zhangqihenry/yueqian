import type { ReactNode, SVGProps } from 'react';
import { motion } from 'motion/react';
import type { FileKind } from '../lib/api';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 20, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  );
}

const make = (children: ReactNode) => (props: IconProps) => <Svg {...props}>{children}</Svg>;

export const IconArrowRight = make(<path d="M5 12h14M13 6l6 6-6 6" />);
export const IconArrowLeft = make(<path d="M19 12H5M11 6l-6 6 6 6" />);
export const IconDownload = make(<path d="M12 4v11M7 11l5 5 5-5M5 20h14" />);
export const IconUpload = make(<path d="M12 16V5M7 9l5-5 5 5M5 20h14" />);
export const IconCheck = make(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const IconClose = make(<path d="M6 6l12 12M18 6L6 18" />);
export const IconPlus = make(<path d="M12 5v14M5 12h14" />);
export const IconTrash = make(<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />);
export const IconEdit = make(<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />);
export const IconChevron = make(<path d="M6 9l6 6 6-6" />);
export const IconSearch = make(
  <>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </>,
);
export const IconMore = make(
  <>
    <circle cx="5" cy="12" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
    <circle cx="19" cy="12" r="1.2" fill="currentColor" />
  </>,
);
export const IconUsers = make(
  <>
    <circle cx="10" cy="8" r="3.2" />
    <path d="M4 19v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1M16.5 5.2a3.2 3.2 0 0 1 0 5.6M20 19v-1a4 4 0 0 0-2.4-3.6" />
  </>,
);
export const IconKey = make(
  <>
    <circle cx="8" cy="15" r="4" />
    <path d="M11 12l8.5-8.5M16 7l2.5 2.5M13.5 9.5l2 2" />
  </>,
);
export const IconBuilding = make(
  <path d="M5 20V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v15M15 10h3a1 1 0 0 1 1 1v9M3 20h18M9 8h2M9 12h2M9 16h2" />,
);
export const IconLogout = make(<path d="M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M15 8l4 4-4 4M19 12H9" />);
export const IconSettings = make(
  <>
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="8" cy="17" r="2" />
  </>,
);
export const IconUndo = make(<path d="M4 5v5h5M4.6 14a8 8 0 1 0 1.7-7.6L4 10" />);
export const IconPen = make(<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1z" />);
export const IconImage = make(
  <>
    <rect x="4" y="5" width="16" height="14" rx="2" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="M20 15l-4.5-4.5L7 19" />
  </>,
);
export const IconFile = make(
  <path d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h4" />,
);
export const IconVideo = make(
  <>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M10 9.5v5l4.5-2.5z" />
  </>,
);
export const IconMusic = make(
  <>
    <path d="M9 18V6l10-2v12" />
    <circle cx="7" cy="18" r="2" />
    <circle cx="17" cy="16" r="2" />
  </>,
);
export const IconArchive = make(
  <>
    <rect x="4" y="4" width="16" height="5" rx="1" />
    <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4" />
  </>,
);
export const IconExternal = make(
  <path d="M14 5h5v5M19 5l-8 8M11 6H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-5" />,
);
/** 员工端：一个打开的页面，里面是使用它的人 */
export const IconStaffSite = make(
  <>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M3 8.5h18" />
    <circle cx="12" cy="12.6" r="1.7" />
    <path d="M8.6 17.4c.5-1.5 1.8-2.3 3.4-2.3s2.9.8 3.4 2.3" />
  </>,
);

export function IconGithub({ size = 20, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden {...rest}>
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
    </svg>
  );
}

export const IconLock = make(
  <>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </>,
);
export const IconTable = make(
  <>
    <rect x="4" y="5" width="16" height="14" rx="1.5" />
    <path d="M4 10h16M10 5v14" />
  </>,
);
export const IconType = make(<path d="M5 19L11.2 5h1.6L19 19M7.6 14h8.8" />);
export const IconRefresh = make(<path d="M20 5v5h-5M19.4 14a8 8 0 1 1-1.7-7.6L20 10" />);
export const IconCrop =make(<path d="M7 3v14h14M3 7h14v14" />);

export function FileKindIcon({ kind, ...rest }: IconProps & { kind: FileKind }) {
  if (kind === 'video') return <IconVideo {...rest} />;
  if (kind === 'image') return <IconImage {...rest} />;
  if (kind === 'audio') return <IconMusic {...rest} />;
  if (kind === 'other') return <IconArchive {...rest} />;
  return <IconFile {...rest} />;
}

/* ---------- 带形变的图标 ---------- */

const morph = { type: 'spring', stiffness: 420, damping: 30 } as const;

/** 播放与暂停之间的形变 */
export function IconPlayPause({ paused, size = 20 }: { paused: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <motion.path
        initial={false}
        animate={{ d: paused ? 'M7 5 L12.5 8.5 L12.5 15.5 L7 19 Z' : 'M6.5 5 L10 5 L10 19 L6.5 19 Z' }}
        transition={morph}
      />
      <motion.path
        initial={false}
        animate={{ d: paused ? 'M12.5 8.5 L18 12 L18 12 L12.5 15.5 Z' : 'M14 5 L17.5 5 L17.5 19 L14 19 Z' }}
        transition={morph}
      />
    </svg>
  );
}

/** 密码显示与隐藏：斜线划入划出 */
export function IconEye({ off, size = 20 }: { off: boolean; size?: number }) {
  return (
    <Svg size={size}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" />
      <motion.path
        d="M4 4l16 16"
        initial={false}
        animate={{ pathLength: off ? 1 : 0, opacity: off ? 1 : 0 }}
        transition={{ duration: 0.25 }}
      />
    </Svg>
  );
}

/** 逐笔画出的对勾 */
export function IconCheckDraw({ size = 20, delay = 0 }: { size?: number; delay?: number }) {
  return (
    <Svg size={size} strokeWidth={2.2}>
      <motion.path
        d="M5 12.5l4.5 4.5L19 7.5"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.35, delay, ease: 'easeOut' }}
      />
    </Svg>
  );
}

export function Spinner({ size = 18 }: { size?: number }) {
  return (
    <svg className="spinner" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".2" strokeWidth="2.4" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
