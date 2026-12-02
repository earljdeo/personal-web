type Props = {
  monogram: string
  name: string
  onClick?: () => void
}

/** "DC" mark plus the display name; links back to the top (design handoff §3.3, §7.5). */
export function Brand({ monogram, name, onClick }: Props) {
  return (
    <a href="#home" className="brand" onClick={onClick}>
      <span className="brand-mark" aria-hidden="true">
        {monogram}
      </span>
      <span className="brand-name">{name}</span>
    </a>
  )
}
