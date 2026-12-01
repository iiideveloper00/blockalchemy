import { icon } from '../render/icons'
import { tr } from './common'
export function installArt(ios: boolean) {
  const step = (art: string, label: string) => '<div><i>' + art + '</i><b>' + label + '</b></div>'
  return (
    '<div class="install-art"><div class="install-device"><img src="/icon-180.png" width="68" height="68" alt="">' +
    '<i></i></div><div class="install-steps">' +
    (ios
      ? step(icon('share', 30), tr('shareStep')) +
        icon('next', 15) +
        step(icon('addHome', 30), tr('installTitle'))
      : step(icon('download', 30), tr('installAction')) +
        icon('next', 15) +
        step(icon('grid', 30), tr('installTitle'))) +
    '</div></div>'
  )
}
