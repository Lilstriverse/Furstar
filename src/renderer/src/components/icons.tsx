interface IconProps {
  size?: number
}

function Svg({
  size = 18,
  children
}: IconProps & { children: React.ReactNode }): React.JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )
}

export function AtlasIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="2.6" />
      <ellipse cx="12" cy="12" rx="9" ry="4.2" transform="rotate(-24 12 12)" />
      <circle cx="20.2" cy="8.4" r="1.2" fill="currentColor" stroke="none" />
    </Svg>
  )
}

export function DirectoryIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <circle cx="8.5" cy="8" r="3" />
      <path d="M3.5 19c0-2.4 2.2-4.2 5-4.2s5 1.8 5 4.2" />
      <path d="M16.5 7h4M16.5 12h4M16.5 17h4" />
    </Svg>
  )
}

export function CreateIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M12 8.2v7.6M8.2 12h7.6" />
    </Svg>
  )
}

export function LibraryIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <path d="M4.5 5.2A2.2 2.2 0 0 1 6.7 3h11.3v18H6.7a2.2 2.2 0 0 1-2.2-2.2z" />
      <path d="M8.2 7.4h6.4" />
    </Svg>
  )
}

export function HomeIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <path d="M4 11.2 12 4l8 7.2" />
      <path d="M6.4 9.8V20h11.2V9.8" />
    </Svg>
  )
}

export function MusicIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <path d="M9.4 17.6V6.2l9-1.8v11" />
      <circle cx="6.7" cy="17.9" r="2.6" />
      <circle cx="15.7" cy="15.6" r="2.6" />
    </Svg>
  )
}

export function BrightnessIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <circle cx="12" cy="12" r="3.8" />
      <path d="M12 3.2v2M12 18.8v2M3.2 12h2M18.8 12h2M5.8 5.8l1.4 1.4M16.8 16.8l1.4 1.4M18.2 5.8 16.8 7.2M7.2 16.8l-1.4 1.4" />
    </Svg>
  )
}

export function SettingsIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <path d="M4 6h16M4 12h16M4 18h16" />
      <circle cx="9" cy="6" r="2" />
      <circle cx="15" cy="12" r="2" />
      <circle cx="8" cy="18" r="2" />
    </Svg>
  )
}

export function SearchIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <circle cx="11" cy="11" r="6" />
      <path d="m16 16 4 4" />
    </Svg>
  )
}

export function CloseIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <path d="m6.4 6.4 11.2 11.2M17.6 6.4 6.4 17.6" />
    </Svg>
  )
}

export function FullscreenIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </Svg>
  )
}

export function ArrowLeftIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <path d="M14.4 6 8.4 12l6 6" />
    </Svg>
  )
}

export function SparkIcon({ size }: IconProps): React.JSX.Element {
  return (
    <Svg size={size}>
      <path d="M12 3.6l1.9 5.1 5.1 1.9-5.1 1.9L12 17.6l-1.9-5.1L5 10.6l5.1-1.9z" />
    </Svg>
  )
}
