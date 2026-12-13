import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeftIcon, SparkIcon } from '@renderer/components/icons'

const LIBRARY_ENTRIES = [
  { key: 'story', title: '故事', text: '角色的分期故事与长文本会集中在这里。' },
  { key: 'timeline', title: '生命线', text: '重要时刻、图片与事件排序将沿时间轴展开。' },
  { key: 'artwork', title: '稿件', text: '约稿画廊、画师与授权信息后续接入。' },
  { key: 'quotes', title: '心灵话语', text: '每位角色的留言与台词会汇总在这里。' }
]

export function LibraryPage(): React.JSX.Element {
  const navigate = useNavigate()

  return (
    <div className="page">
      <header className="page__header">
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => navigate('/atlas')}>
          <ArrowLeftIcon size={14} />
          返回星图
        </button>
        <div className="page__heading">
          <h1 className="page__title">资料</h1>
          <p className="page__subtitle">故事、生命线、稿件与心灵话语的统一入口</p>
        </div>
      </header>

      <div className="page__scroll scroll-area">
        <div className="entry-grid">
          <Link className="entry-card" to="/archive">
            <span className="entry-card__title">
              角色目录
              <span className="badge">可用</span>
            </span>
            <span className="entry-card__text">按当前有效位置分组的全部角色，可进入完整资料。</span>
          </Link>

          {LIBRARY_ENTRIES.map((entry) => (
            <div className="entry-card" key={entry.key}>
              <span className="entry-card__title">
                {entry.title}
                <span className="badge">后续开放</span>
              </span>
              <span className="entry-card__text">{entry.text}</span>
            </div>
          ))}

          <Link className="entry-card" to="/relationships">
            <span className="entry-card__title">
              关系图
              <span className="badge">占位</span>
            </span>
            <span className="entry-card__text">关系数据与入口已预留，第一版只展示占位页面。</span>
          </Link>
        </div>

        <div className="placeholder-panel">
          <SparkIcon size={22} />
          <p className="placeholder-panel__title">故事与稿件将在后续版本开放</p>
          <p className="placeholder-panel__text">
            角色、地点、设置与搜索已接入真实本地资料库；故事、生命线、稿件和心灵话语的编辑通道将在后续版本开放。
          </p>
        </div>
      </div>
    </div>
  )
}
