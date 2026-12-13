import { useNavigate } from 'react-router-dom'
import { ArrowLeftIcon, DirectoryIcon } from '@renderer/components/icons'

export function RelationshipsPage(): React.JSX.Element {
  const navigate = useNavigate()

  return (
    <div className="page">
      <header className="page__header">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => navigate('/archive')}
        >
          <ArrowLeftIcon size={14} />
          返回角色目录
        </button>
        <div className="page__heading">
          <h1 className="page__title">关系图</h1>
          <p className="page__subtitle">后续开放</p>
        </div>
      </header>

      <div className="page__scroll scroll-area">
        <div className="placeholder-panel">
          <DirectoryIcon size={24} />
          <p className="placeholder-panel__title">关系图将在后续阶段开放</p>
          <p className="placeholder-panel__text">
            第一版只保留入口与数据结构，不实现自动布局算法；有向箭头、强度与备注会在关系图正式
            发布时提供。
          </p>
          <button type="button" className="btn btn--sm" onClick={() => navigate('/archive')}>
            返回角色目录
          </button>
        </div>
      </div>
    </div>
  )
}
