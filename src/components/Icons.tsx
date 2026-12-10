// Ikon UI fungsional (DESIGN §4): SVG inline 24×24, garis 1,5 px, ujung dan sambungan siku, selalu dekoratif
// (`aria-hidden`), karena tombol dan tautan yang memakainya sudah punya teks atau label sendiri.
import type { ReactNode, SVGProps } from 'react';

type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'>;

function Svg({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function IconMenu(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </Svg>
  );
}

export function IconClose(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />
    </Svg>
  );
}

export function IconArrowLeft(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M20 12H4.5M10.5 6l-6 6 6 6" />
    </Svg>
  );
}

export function IconArrowRight(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 12h15.5M13.5 6l6 6-6 6" />
    </Svg>
  );
}

export function IconPause(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M8.5 5v14M15.5 5v14" />
    </Svg>
  );
}

export function IconPlay(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 4.5v15L19 12 7 4.5z" />
    </Svg>
  );
}

/** Gelembung percakapan dengan ekor, bentuk sederhana untuk WhatsApp. */
export function IconWhatsApp(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 4h16v12H10l-4.5 4v-4H4z" />
      <path d="M9 8.5c0 2.5 2 4.5 4.5 4.5" />
    </Svg>
  );
}

export function IconInstagram(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 4h16v16H4z" />
      <circle cx="12" cy="12" r="3.75" />
      <path d="M16.75 7.25h.01" />
    </Svg>
  );
}

export function IconMail(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3.5 5.5h17v13h-17z" />
      <path d="M3.5 6l8.5 7 8.5-7" />
    </Svg>
  );
}
