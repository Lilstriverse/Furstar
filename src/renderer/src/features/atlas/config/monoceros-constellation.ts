/**
 * 麒麟座（Monoceros）主要恒星近似位置（RA 小时 / Dec 度）与星座连线参考。
 * 采用公开天文星表常识中的亮星近似坐标，用于总宇宙 3D 星座结构创作；
 * 不追求天球坐标精度，也不直接复制任何带版权星图图片。
 */
export interface MonocerosStar {
  id: string
  ra: number
  dec: number
  magnitude: number
  tone: 'blue' | 'white' | 'warm' | 'gold'
}

export const MONOCEROS_STARS: readonly MonocerosStar[] = [
  { id: 'beta', ra: 6.4803, dec: -7.033, magnitude: 3.76, tone: 'blue' },
  { id: 'alpha', ra: 7.6872, dec: -9.551, magnitude: 3.94, tone: 'warm' },
  { id: 'gamma', ra: 6.2475, dec: -6.276, magnitude: 3.98, tone: 'warm' },
  { id: 'delta', ra: 7.1975, dec: -0.493, magnitude: 4.15, tone: 'white' },
  { id: 'epsilon', ra: 6.3961, dec: 4.593, magnitude: 4.39, tone: 'white' },
  { id: 'zeta', ra: 8.1431, dec: -2.987, magnitude: 4.36, tone: 'warm' },
  { id: '13', ra: 6.5486, dec: 7.332, magnitude: 4.5, tone: 'blue' },
  { id: '18', ra: 6.7975, dec: 2.412, magnitude: 4.47, tone: 'warm' },
  { id: '28', ra: 8.0172, dec: -0.836, magnitude: 4.69, tone: 'blue' },
  { id: '15', ra: 6.6828, dec: 9.895, magnitude: 4.66, tone: 'blue' },
  { id: '27', ra: 7.8583, dec: -3.272, magnitude: 4.93, tone: 'blue' },
  { id: '20', ra: 7.0692, dec: -4.24, magnitude: 4.99, tone: 'white' },
  { id: '12', ra: 6.3778, dec: -2.174, magnitude: 5.0, tone: 'white' },
  { id: '10', ra: 6.38, dec: -4.461, magnitude: 5.06, tone: 'blue' },
  { id: '25', ra: 7.6039, dec: -6.762, magnitude: 5.14, tone: 'white' },
  { id: '2', ra: 6.1186, dec: -5.594, magnitude: 5.04, tone: 'warm' },
  { id: '3', ra: 6.1636, dec: -10.526, magnitude: 5.0, tone: 'white' },
  { id: '7', ra: 6.2458, dec: -7.388, magnitude: 5.27, tone: 'white' },
  { id: '11', ra: 6.4056, dec: -7.028, magnitude: 5.2, tone: 'white' },
  { id: '16', ra: 6.7806, dec: 8.586, magnitude: 5.92, tone: 'white' },
  { id: '6', ra: 6.2825, dec: -8.35, magnitude: 5.1, tone: 'blue' },
  { id: '19', ra: 7.0453, dec: -4.123, magnitude: 5.6, tone: 'warm' },
  { id: '21', ra: 7.1861, dec: -4.06, magnitude: 5.4, tone: 'white' },
  { id: '24', ra: 7.4306, dec: -5.68, magnitude: 5.4, tone: 'white' },
  { id: '4', ra: 6.2489, dec: -11.2, magnitude: 5.2, tone: 'blue' },
  { id: 'betaB', ra: 6.4811, dec: -7.045, magnitude: 5.0, tone: 'blue' },
  { id: 'betaC', ra: 6.4819, dec: -7.058, magnitude: 5.3, tone: 'blue' }
]

export const MONOCEROS_MAIN_LINES: readonly [string, string][] = [
  ['gamma', 'beta'],
  ['beta', '12'],
  ['12', '18'],
  ['18', '13'],
  ['13', '15'],
  ['15', '16'],
  ['18', 'epsilon'],
  ['18', 'delta'],
  ['delta', '20'],
  ['20', '25'],
  ['25', 'alpha'],
  ['alpha', '27'],
  ['27', 'zeta'],
  ['delta', '28'],
  ['28', 'zeta'],
  ['gamma', '7'],
  ['gamma', '2'],
  ['2', '3'],
  ['3', '4'],
  ['beta', '10'],
  ['10', '12']
]

export const MONOCEROS_SECONDARY_LINES: readonly [string, string][] = [
  ['beta', 'betaB'],
  ['betaB', 'betaC'],
  ['beta', '11'],
  ['11', 'gamma'],
  ['gamma', '6'],
  ['6', 'beta'],
  ['delta', '21'],
  ['21', '20'],
  ['24', 'alpha'],
  ['24', '25'],
  ['13', '16'],
  ['beta', '2']
]

export const MONOCEROS_REFERENCE_RA = 7.05
export const MONOCEROS_X_SCALE = 1.6
export const MONOCEROS_Y_SCALE = 0.11
export const MONOCEROS_Z_SCALE = 0.22
