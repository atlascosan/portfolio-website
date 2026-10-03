type Props = {name: string; size?: number; className?: string};
export default function Icon({name, size = 32, className = ''}: Props) {
  return <img className={`xp-icon ${className}`} src={`/assets/icons/${name}.png`} width={size} height={size} alt="" draggable={false} />;
}
