import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import {
  createEarthCloudTexture,
  createEarthRoughnessTexture,
  createEarthTexture,
  createFlatNormalTexture,
  createSolidTexture
} from './canvas-textures'
import { createFourDWatercolorFallback } from './four-d-textures'
import {
  createPlanetSurfaceTexture,
  createSaturnRingTexture,
  createSkyBackdropTexture,
  createSunSurfaceTexture,
  type SkyBackdropPalette
} from './planet-textures'
import type { AtlasTextureState } from './texture-loader'

/**
 * 公开快照专用：不携带第三方或本地摄影贴图，全部沿用项目自制的程序化 fallback。
 * 真实贴图入口见私有开发仓库；此文件仅存在于公开快照。
 */
function useOwnedTexture<T extends THREE.Texture>(texture: T): T {
  useEffect(() => () => texture.dispose(), [texture])
  return texture
}

export interface EarthSurfaceTextures {
  day: THREE.Texture
  clouds: THREE.Texture
  night: THREE.Texture
  normal: THREE.Texture
  roughness: THREE.Texture
}

export function useEarthSurfaceTextures(): EarthSurfaceTextures {
  const day = useOwnedTexture(useMemo(() => createEarthTexture(), []))
  const clouds = useOwnedTexture(useMemo(() => createEarthCloudTexture(), []))
  const night = useOwnedTexture(useMemo(() => createSolidTexture('#000000'), []))
  const normal = useOwnedTexture(useMemo(() => createFlatNormalTexture(), []))
  const roughness = useOwnedTexture(useMemo(() => createEarthRoughnessTexture(), []))
  return { day, clouds, night, normal, roughness }
}

export function usePlanetTexture(placeCode: string): THREE.Texture {
  return useOwnedTexture(useMemo(() => createPlanetSurfaceTexture(placeCode), [placeCode]))
}

export function useSunTexture(): THREE.Texture {
  return useOwnedTexture(useMemo(() => createSunSurfaceTexture(), []))
}

export function useSaturnRingTexture(innerRatio: number): THREE.Texture {
  return useOwnedTexture(useMemo(() => createSaturnRingTexture(innerRatio), [innerRatio]))
}

export function useSkyTexture(palette: SkyBackdropPalette): THREE.Texture {
  return useOwnedTexture(useMemo(() => createSkyBackdropTexture(palette), [palette]))
}

export function useRosetteFullscreenTexture(): AtlasTextureState {
  const texture = useOwnedTexture(useMemo(() => createSolidTexture('#000000'), []))
  return useMemo(() => ({ texture, ready: false }), [texture])
}

export function useRosetteSpriteTexture(): AtlasTextureState {
  const texture = useOwnedTexture(useMemo(() => createSolidTexture('#000000'), []))
  return useMemo(() => ({ texture, ready: false }), [texture])
}

export function useBlackHoleSpriteTexture(): AtlasTextureState {
  const texture = useOwnedTexture(useMemo(() => createSolidTexture('#000000'), []))
  return useMemo(() => ({ texture, ready: false }), [texture])
}

export function useFourDBackdropTexture(): AtlasTextureState {
  const texture = useOwnedTexture(useMemo(() => createFourDWatercolorFallback(), []))
  return useMemo(() => ({ texture, ready: false }), [texture])
}

const PUBLIC_FOUR_D_BACKDROP_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1736"/><stop offset="0.55" stop-color="#1a3d6e"/><stop offset="1" stop-color="#10112a"/></linearGradient></defs><rect width="16" height="9" fill="url(#g)"/></svg>'

export const FOUR_D_BACKDROP_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(PUBLIC_FOUR_D_BACKDROP_SVG)}`
