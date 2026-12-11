type Props = {
  monogram: string
  name: string
  /** The menu's Home label, spoken after the name: "Deo Co, Home". */
  homeLabel: string
  onClick?: () => void
}

/** The "DC" pill: links back to the top. Its letters are decorative; the link says whose site. */
export function Brand({ monogram, name, homeLabel, onClick }: Props) {
  return (
    <a href="#home" className="btn btn-pill brand" aria-label={`${name}, ${homeLabel}`} onClick={onClick}>
      <span aria-hidden="true">{monogram}</span>
    </a>
  )
}
