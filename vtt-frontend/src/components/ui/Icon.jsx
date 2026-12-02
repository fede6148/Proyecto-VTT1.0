import SelectIcon from '../../assets/icons/select.svg?react';
import TokenIcon from '../../assets/icons/token.svg?react';
import WallIcon from '../../assets/icons/wall.svg?react';
import DoorIcon from '../../assets/icons/door.svg?react';
import RegionIcon from '../../assets/icons/region.svg?react';
import LightIcon from '../../assets/icons/light.svg?react';

const ICONS = {
  select: SelectIcon,
  token: TokenIcon,
  wall: WallIcon,
  door: DoorIcon,
  region: RegionIcon,
  light: LightIcon,
};

export default function Icon({
  name,
  className,
}) {
  const Component = ICONS[name];

  if (!Component) {
    console.warn(`Icon "${name}" no encontrado`);
    return null;
  }

  return <Component className={className} />;
}