import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { ArrowLeftIcon } from '@renderer/components/icons'

/** 沉浸模式返回热区：按钮默认透明且不可点击，悬停左上角热区后渐显。 */
export function ImmersiveExit(): React.JSX.Element | null {
  const atlasImmersive = useAppUiStore((state) => state.atlasImmersive)
  const exitAtlasImmersive = useAppUiStore((state) => state.exitAtlasImmersive)

  if (!atlasImmersive) return null

  return (
    <div className="atlas-immersive-exit">
      <button
        type="button"
        className="atlas-immersive-exit__button"
        onClick={exitAtlasImmersive}
        aria-label="返回星图"
        title="返回星图"
      >
        <ArrowLeftIcon size={14} />
        <span>返回星图</span>
      </button>
    </div>
  )
}
