import { useId } from 'react';
import { motion } from 'motion/react';

/** 印章：边缘带一点斑驳，落下时由大到小盖在纸面上 */
export function Stamp({ text, width = 150, animate = false }: { text: string; width?: number; animate?: boolean }) {
  const id = useId();
  const svg = (
    <svg viewBox="0 0 168 84" width={width} role="img" aria-label={text}>
      <defs>
        <filter id={id} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.2 2.7" result="mask" />
          <feComposite in="SourceGraphic" in2="mask" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#${CSS.escape(id)})`} fill="none" stroke="currentColor">
        <rect x="4" y="4" width="160" height="76" rx="11" strokeWidth="4.5" />
        <rect x="12.5" y="12.5" width="143" height="59" rx="5" strokeWidth="1.5" />
        <text
          x={84 + (text.length > 2 ? 2.5 : 5)}
          y="43"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={text.length > 2 ? 33 : 38}
          fontWeight="700"
          letterSpacing={text.length > 2 ? 5 : 10}
          fill="currentColor"
          strokeWidth="1.1"
          strokeLinejoin="round"
        >
          {text}
        </text>
      </g>
    </svg>
  );
  if (!animate) return <span className="stamp">{svg}</span>;
  return (
    <motion.span
      className="stamp"
      initial={{ scale: 2.4, opacity: 0, rotate: -22 }}
      animate={{ scale: 1, opacity: 1, rotate: -9 }}
      transition={{ type: 'spring', stiffness: 520, damping: 24, mass: 0.9, delay: 0.15 }}
    >
      {svg}
    </motion.span>
  );
}
