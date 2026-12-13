interface StatusPillProps {
  label: string
  color: string
}

export function StatusPill({ label, color }: StatusPillProps): React.JSX.Element {
  return (
    <span
      className="status-pill"
      style={{
        color,
        borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${color} 16%, transparent)`
      }}
    >
      {label}
    </span>
  )
}
