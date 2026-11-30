import type { ImmichApi } from './api'

declare global {
  interface Window {
    api: ImmichApi
  }
}

export {}
