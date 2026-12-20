import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

export interface AtlasTextureOptions {
  colorSpace?: THREE.ColorSpace
  anisotropy?: number
  wrapS?: THREE.Wrapping
  wrapT?: THREE.Wrapping
  flipY?: boolean
}

interface TextureCacheEntry {
  texture: THREE.Texture | null
  promise: Promise<THREE.Texture> | null
  pending: boolean
  refs: number
  failed: boolean
}

interface TextureLease {
  texture: THREE.Texture | null
  promise: Promise<THREE.Texture> | null
  release: () => void
}

const textureCache = new Map<string, TextureCacheEntry>()
const textureLoader = new THREE.TextureLoader()

function applyTextureOptions(texture: THREE.Texture, options?: AtlasTextureOptions): void {
  texture.colorSpace = options?.colorSpace ?? THREE.SRGBColorSpace
  texture.anisotropy = options?.anisotropy ?? 4
  texture.wrapS = options?.wrapS ?? THREE.RepeatWrapping
  texture.wrapT = options?.wrapT ?? THREE.ClampToEdgeWrapping
  texture.flipY = options?.flipY ?? true
  texture.needsUpdate = true
}

function removeEntry(key: string, entry: TextureCacheEntry): void {
  if (entry.texture) {
    entry.texture.dispose()
    entry.texture = null
  }
  if (textureCache.get(key) === entry) textureCache.delete(key)
}

/**
 * 本地纹理共享缓存：同一 URL 在多个组件间只解码一次，引用计数归零时释放 GPU 资源。
 * 纹理只从随包静态资源加载，不发起任何网络请求。
 */
function acquireTexture(key: string, url: string, options?: AtlasTextureOptions): TextureLease {
  let entry = textureCache.get(key)
  if (!entry) {
    entry = { texture: null, promise: null, pending: false, refs: 0, failed: false }
    textureCache.set(key, entry)
  }

  const activeEntry = entry
  activeEntry.refs += 1

  if (!activeEntry.texture && !activeEntry.pending && !activeEntry.failed) {
    activeEntry.pending = true
    const promise = textureLoader
      .loadAsync(url)
      .then((texture) => {
        applyTextureOptions(texture, options)
        activeEntry.pending = false
        activeEntry.promise = null
        if (activeEntry.refs <= 0) {
          texture.dispose()
          activeEntry.texture = null
          if (textureCache.get(key) === activeEntry) textureCache.delete(key)
          return texture
        }
        activeEntry.texture = texture
        return texture
      })
      .catch((error: unknown) => {
        activeEntry.pending = false
        activeEntry.promise = null
        activeEntry.failed = true
        if (activeEntry.refs <= 0 && textureCache.get(key) === activeEntry) {
          textureCache.delete(key)
        }
        throw error
      })
    activeEntry.promise = promise
    promise.catch(() => undefined)
  }

  let released = false
  const release = (): void => {
    if (released) return
    released = true
    activeEntry.refs = Math.max(0, activeEntry.refs - 1)
    if (activeEntry.refs > 0) return
    // 加载中的纹理由 then/catch 回调在完成后释放，避免卸载后的竞态泄漏。
    if (activeEntry.pending) return
    removeEntry(key, activeEntry)
  }

  return {
    texture: activeEntry.texture,
    promise: activeEntry.texture ? Promise.resolve(activeEntry.texture) : activeEntry.promise,
    release
  }
}

export interface AtlasTextureState {
  texture: THREE.Texture
  /** 仅当本地真实贴图加载成功时为 true；回退程序化贴图或加载中为 false。 */
  ready: boolean
}

/**
 * 加载随包本地纹理，并返回真实贴图是否就绪的状态。
 * 加载完成前或失败时返回程序化 fallback，场景卸载时释放。
 */
export function useAtlasTextureState(
  key: string,
  url: string,
  createFallback: () => THREE.Texture,
  options?: AtlasTextureOptions
): AtlasTextureState {
  const { colorSpace, anisotropy, wrapS, wrapT, flipY } = options ?? {}
  const fallback = useMemo(() => createFallback(), [createFallback])
  const fallbackDisposedRef = useRef(false)
  const [loaded, setLoaded] = useState<{ key: string; texture: THREE.Texture } | null>(null)

  useEffect(() => {
    fallbackDisposedRef.current = false
    return () => {
      fallback.dispose()
    }
  }, [fallback])

  useEffect(() => {
    let cancelled = false
    const lease = acquireTexture(key, url, { colorSpace, anisotropy, wrapS, wrapT, flipY })
    if (lease.promise) {
      lease.promise
        .then((texture) => {
          if (!cancelled) setLoaded({ key, texture })
        })
        .catch(() => {
          // 本地纹理不可用时保留程序化 fallback，不阻塞渲染。
        })
    }
    return () => {
      cancelled = true
      lease.release()
    }
  }, [key, url, colorSpace, anisotropy, wrapS, wrapT, flipY])

  const activeLoaded = loaded && loaded.key === key ? loaded.texture : null

  useEffect(() => {
    if (!activeLoaded || fallbackDisposedRef.current) return
    fallback.dispose()
    fallbackDisposedRef.current = true
  }, [activeLoaded, fallback])

  return {
    texture: activeLoaded ?? fallback,
    ready: activeLoaded !== null
  }
}

/** 加载随包本地纹理；只关心纹理对象时使用。 */
export function useAtlasTexture(
  key: string,
  url: string,
  createFallback: () => THREE.Texture,
  options?: AtlasTextureOptions
): THREE.Texture {
  return useAtlasTextureState(key, url, createFallback, options).texture
}

/** 仅用于测试与热更新清理：释放缓存中全部纹理。 */
export function clearAtlasTextureCache(): void {
  for (const [key, entry] of textureCache) {
    removeEntry(key, entry)
  }
}
