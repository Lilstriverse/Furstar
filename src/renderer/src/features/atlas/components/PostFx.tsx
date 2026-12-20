import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'

export interface CinematicPostFxProps {
  bloomThreshold?: number
  bloomSmoothing?: number
  bloomIntensity?: number
  bloomRadius?: number
  bloomLevels?: number
  resolutionScale?: number
}

/** 复用现有 postprocessing：适度 Bloom + ACES 色调映射，低分辨率合成以控制 8GB 内存/带宽。 */
export function CinematicPostFx({
  bloomThreshold = 0.68,
  bloomSmoothing = 0.25,
  bloomIntensity = 0.45,
  bloomRadius = 0.55,
  bloomLevels = 4,
  resolutionScale = 0.9
}: CinematicPostFxProps): React.JSX.Element {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false} resolutionScale={resolutionScale}>
      <Bloom
        mipmapBlur
        luminanceThreshold={bloomThreshold}
        luminanceSmoothing={bloomSmoothing}
        intensity={bloomIntensity}
        radius={bloomRadius}
        levels={bloomLevels}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}
