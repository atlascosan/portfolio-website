type Props = { name: string; size?: number; className?: string };

/** Icons are PNGs by default; a name with an extension (e.g. "chess.svg") is used as is. */
export function iconUrl(name: string): string {
  return `/assets/icons/${name.includes('.') ? name : `${name}.png`}`;
}

export default function Icon({ name, size = 32, className = '' }: Props) {
  return <img className={`xp-icon ${className}`} src={iconUrl(name)} width={size} height={size} alt="" draggable={false} />;
}
