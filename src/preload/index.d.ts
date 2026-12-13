import type { FurstarApi } from '../shared/contracts/api'

declare global {
  interface Window {
    furstar: FurstarApi
  }
}

export {}
