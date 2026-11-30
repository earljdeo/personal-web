import styles from './brand.module.scss'

type Props = {
  monogram: string
  name: string
  onClick?: () => void
}

/** "DC" mark plus the display name; links back to the top (design handoff §3.3, §7.5). */
export function Brand({ monogram, name, onClick }: Props) {
  return (
    <a href="#home" className={styles.brand} onClick={onClick}>
      <span className={styles.mark} aria-hidden="true">
        {monogram}
      </span>
      <span className={styles.name}>{name}</span>
    </a>
  )
}
