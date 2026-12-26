import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Artwork } from '@shared/contracts'
import {
  collectArtworkCharacterIds,
  collectArtworkMedia,
  findArtistName,
  formatArtworkPrice,
  primaryArtworkMedia
} from '@renderer/data/archive-view'
import { useArchiveSnapshot } from '@renderer/data/use-archive-data'
import { ArrowLeftIcon } from '@renderer/components/icons'
import { EmptyState } from '@renderer/components/EmptyState'
import { MediaImage } from '@renderer/components/MediaImage'

export function LibraryPage(): React.JSX.Element {
  const navigate = useNavigate()
  const snapshot = useArchiveSnapshot()
  const [characterFilter, setCharacterFilter] = useState('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detailMediaId, setDetailMediaId] = useState<string | null>(null)
  const [detailNatural, setDetailNatural] = useState<{
    mediaId: string
    width: number
    height: number
  } | null>(null)

  const characters = useMemo(() => {
    if (!snapshot) return []
    return [...snapshot.characters].sort((left, right) =>
      left.name.localeCompare(right.name, 'zh-CN')
    )
  }, [snapshot])

  const artworks = useMemo(() => {
    if (!snapshot) return []
    return snapshot.artworks
      .filter((artwork) => !artwork.deletedAt)
      .filter((artwork) => {
        if (characterFilter === 'all') return true
        return snapshot.artworkCharacters.some(
          (link) => link.artworkId === artwork.id && link.characterId === characterFilter
        )
      })
  }, [snapshot, characterFilter])

  const selectedArtwork = artworks.find((artwork) => artwork.id === selectedId) ?? null
  const selectedMedia =
    selectedArtwork && snapshot ? collectArtworkMedia(snapshot, selectedArtwork.id) : []
  const activeDetailMedia =
    selectedMedia.find((media) => media.mediaId === detailMediaId) ?? selectedMedia[0] ?? null
  const detailPortrait =
    activeDetailMedia !== null &&
    detailNatural !== null &&
    detailNatural.mediaId === activeDetailMedia.mediaId &&
    detailNatural.height > detailNatural.width
  const handleDetailNaturalSize = (size: { width: number; height: number }): void => {
    if (!activeDetailMedia) return
    setDetailNatural({ mediaId: activeDetailMedia.mediaId, ...size })
  }
  const selectedCharacterNames =
    selectedArtwork && snapshot
      ? collectArtworkCharacterIds(snapshot, selectedArtwork.id)
          .map((id) => snapshot.characters.find((character) => character.id === id)?.name)
          .filter((name): name is string => Boolean(name))
      : []

  const openArtwork = (artwork: Artwork): void => {
    setSelectedId(artwork.id)
    setDetailMediaId(snapshot ? (primaryArtworkMedia(snapshot, artwork.id)?.mediaId ?? null) : null)
  }

  const totalArtworks = snapshot
    ? snapshot.artworks.filter((artwork) => !artwork.deletedAt).length
    : 0

  return (
    <div className="page">
      <header className="page__header">
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => navigate('/atlas')}>
          <ArrowLeftIcon size={14} />
          返回星图
        </button>
        <div className="page__heading">
          <h1 className="page__title">资料库</h1>
          <p className="page__subtitle">
            {artworks.length} 张稿件 · 共 {totalArtworks} 张 · 真实本地资料
          </p>
        </div>
        <div className="page__controls">
          <Link className="btn btn--sm" to="/archive">
            角色目录
          </Link>
          <select
            className="select select--compact"
            value={characterFilter}
            onChange={(event) => {
              setCharacterFilter(event.target.value)
              setSelectedId(null)
              setDetailMediaId(null)
            }}
            aria-label="按角色过滤"
          >
            <option value="all">全部角色</option>
            {characters.map((character) => (
              <option key={character.id} value={character.id}>
                {character.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="page__scroll scroll-area">
        {selectedArtwork ? (
          <article className="panel archive-detail library-detail" aria-label="稿件详情">
            <header className="archive-detail__head">
              <div>
                <p className="archive-detail__eyebrow">稿件详情</p>
                <h2 className="archive-detail__title">{selectedArtwork.title}</h2>
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  setSelectedId(null)
                  setDetailMediaId(null)
                }}
              >
                关闭
              </button>
            </header>
            <div
              className={
                detailPortrait
                  ? 'archive-detail__body archive-detail__body--portrait'
                  : 'archive-detail__body'
              }
            >
              <div className="archive-detail__visual">
                <div className="archive-detail__large-media">
                  {activeDetailMedia ? (
                    <MediaImage
                      mediaId={activeDetailMedia.mediaId}
                      variant="display"
                      fit="contain"
                      onNaturalSize={handleDetailNaturalSize}
                      alt={`${selectedArtwork.title} 大图`}
                    />
                  ) : (
                    <div className="media-image media-image--empty">暂无授权图片（占位卡片）</div>
                  )}
                </div>
                {selectedMedia.length > 1 ? (
                  <div className="archive-media-row archive-detail__thumbs">
                    {selectedMedia.map((media) => (
                      <button
                        type="button"
                        className={
                          activeDetailMedia?.mediaId === media.mediaId
                            ? 'archive-media-thumb archive-media-thumb--active'
                            : 'archive-media-thumb'
                        }
                        key={media.mediaId}
                        onClick={() => setDetailMediaId(media.mediaId)}
                        aria-label={`查看${media.role === 'primary' ? '主图' : '附加图'}`}
                      >
                        <MediaImage
                          mediaId={media.mediaId}
                          variant="thumbnail"
                          fit="contain"
                          alt="稿件缩略图"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="archive-detail__info">
                <dl className="archive-detail__meta">
                  <div>
                    <dt>画师</dt>
                    <dd>{findArtistName(snapshot, selectedArtwork.artistId)}</dd>
                  </div>
                  <div>
                    <dt>日期</dt>
                    <dd>{selectedArtwork.dateDisplay || '未记录'}</dd>
                  </div>
                  <div>
                    <dt>约稿状态</dt>
                    <dd>{selectedArtwork.commissionStatus || '未记录'}</dd>
                  </div>
                  <div>
                    <dt>价格</dt>
                    <dd>
                      {formatArtworkPrice(selectedArtwork.priceMinor, selectedArtwork.currencyCode)}
                    </dd>
                  </div>
                  <div>
                    <dt>关联角色</dt>
                    <dd>
                      {selectedCharacterNames.length > 0
                        ? selectedCharacterNames.join('、')
                        : '未关联角色'}
                    </dd>
                  </div>
                </dl>
                <div className="archive-detail__text-block">
                  <h3 className="archive-detail__label">授权说明</h3>
                  <p className="archive-detail__text">{selectedArtwork.licenseText || '未记录'}</p>
                </div>
                <div className="archive-detail__text-block">
                  <h3 className="archive-detail__label">备注</h3>
                  <p className="archive-detail__text">{selectedArtwork.notes || '未记录'}</p>
                </div>
              </div>
            </div>
          </article>
        ) : null}

        {artworks.length === 0 ? (
          <EmptyState
            title={totalArtworks === 0 ? '资料库里还没有稿件' : '没有找到符合条件的稿件'}
            description={
              totalArtworks === 0
                ? '在角色完整资料页中新建稿件并上传图片后，会在这里汇总显示。'
                : '试试切换到其他角色过滤条件。'
            }
            action={
              totalArtworks === 0 ? (
                <Link className="btn btn--sm" to="/archive">
                  打开角色目录
                </Link>
              ) : (
                <button
                  type="button"
                  className="btn btn--sm"
                  onClick={() => setCharacterFilter('all')}
                >
                  清除过滤
                </button>
              )
            }
          />
        ) : (
          <div className="library-grid">
            {artworks.map((artwork) => {
              const primary = snapshot ? primaryArtworkMedia(snapshot, artwork.id) : null
              const linkedNames = snapshot
                ? collectArtworkCharacterIds(snapshot, artwork.id)
                    .map((id) => snapshot.characters.find((character) => character.id === id)?.name)
                    .filter((name): name is string => Boolean(name))
                : []
              return (
                <button
                  type="button"
                  className="library-card"
                  key={artwork.id}
                  onClick={() => openArtwork(artwork)}
                >
                  <span className="library-card__thumb">
                    <MediaImage
                      mediaId={primary?.mediaId}
                      variant="artwork_preview"
                      fit="contain"
                      alt={artwork.title}
                      placeholder="暂无图片"
                    />
                  </span>
                  <span className="library-card__body">
                    <span className="library-card__title">{artwork.title}</span>
                    <span className="library-card__meta">
                      {findArtistName(snapshot, artwork.artistId)} ·{' '}
                      {artwork.dateDisplay || '日期未记录'}
                    </span>
                    <span className="library-card__meta">
                      {artwork.commissionStatus || '约稿状态未记录'}
                      {linkedNames.length > 0 ? ` · ${linkedNames.join('、')}` : ''}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
