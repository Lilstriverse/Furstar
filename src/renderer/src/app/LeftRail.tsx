import { NavLink, useNavigate } from 'react-router-dom'
import { AtlasIcon, CreateIcon, DirectoryIcon, LibraryIcon } from '@renderer/components/icons'
import { useAppUiStore } from '@renderer/ui/app-ui-store'

function railLinkClass({ isActive }: { isActive: boolean }): string {
  return isActive ? 'rail__item rail__item--active' : 'rail__item'
}

interface LeftRailProps {
  hidden?: boolean
}

export function LeftRail({ hidden = false }: LeftRailProps): React.JSX.Element {
  const navigate = useNavigate()
  const beginPlacementMode = useAppUiStore((state) => state.beginPlacementMode)

  return (
    <nav className="rail rail--left" aria-label="主任务栏" hidden={hidden}>
      <NavLink to="/atlas" className={railLinkClass} title="星图">
        <span className="rail__icon">
          <AtlasIcon />
        </span>
        <span>星图</span>
      </NavLink>

      <NavLink to="/archive" className={railLinkClass} title="角色目录">
        <span className="rail__icon">
          <DirectoryIcon />
        </span>
        <span>角色目录</span>
      </NavLink>

      <button
        type="button"
        className="rail__item rail__item--create"
        onClick={() => {
          // 创造始终在星图上下文中进行；从其它页面点击时先回到星图。
          navigate('/atlas')
          beginPlacementMode()
        }}
        title="在星图中点击选择落点创造角色"
      >
        <span className="rail__icon">
          <CreateIcon />
        </span>
        <span>创造</span>
      </button>

      <NavLink to="/library" className={railLinkClass} title="资料">
        <span className="rail__icon">
          <LibraryIcon />
        </span>
        <span>资料</span>
      </NavLink>
    </nav>
  )
}
