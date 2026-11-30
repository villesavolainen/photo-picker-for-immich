import type {
  AppInfo,
  Album,
  Asset,
  AssetDetails,
  BasketItem,
  City,
  ClearBasketResult,
  ConnectionInfo,
  ConnectionResult,
  DragResult,
  Person,
  Settings,
  SettingsUpdate,
  TimeBucket,
  ReleaseNotes,
  TimelineFilter,
  UpdateState
} from '../shared/types'

/** The API the preload script exposes to the UI (window.api). */
export interface ImmichApi {
  /** Language, platform and version. Synchronous so the language is known before rendering. */
  appInfo(): AppInfo
  getSettings(): Promise<Settings>
  updateSettings(update: SettingsUpdate): Promise<Settings>
  chooseFolder(): Promise<string | null>
  testConnection(serverUrl: string, apiKey: string): Promise<ConnectionInfo>
  connectionInfo(): Promise<ConnectionResult>

  timeBuckets(filter: TimelineFilter): Promise<TimeBucket[]>
  timeBucket(timeBucket: string, filter: TimelineFilter): Promise<Asset[]>
  allTimelineIds(filter: TimelineFilter): Promise<string[]>
  albums(): Promise<Album[]>
  people(): Promise<Person[]>
  cities(): Promise<City[]>
  cityAssets(city: string): Promise<Asset[]>
  assetDetails(id: string): Promise<AssetDetails>

  basketList(): Promise<BasketItem[]>
  basketAdd(ids: string[]): Promise<number>
  basketRemove(ids: string[]): Promise<void>
  basketRetry(ids: string[]): Promise<void>
  basketClear(): Promise<ClearBasketResult | null>
  basketOpenFolder(): Promise<string>
  /** Synchronous because the drag must start within the same event. */
  startDrag(ids: string[]): DragResult
  /** Clears the dragged marks from the given photos, or from all if ids is omitted. */
  basketResetDragged(ids?: string[]): Promise<void>
  /** RAW photos waiting for a choice: convert to JPG (true) or keep RAW; `remember` saves the setting. */
  basketChooseRaw(convert: boolean, remember: boolean): Promise<void>
  onBasketChanged(cb: (items: BasketItem[]) => void): () => void

  /** Mini basket: opens the narrow always-on-top basket and minimizes the main window. */
  openMini(): Promise<void>
  /** Closes the mini basket and restores the main window. */
  closeMini(): Promise<void>
  /** Moves the mini basket from its header (macOS), with the pointer's screen coordinates. */
  miniDrag(phase: 'start' | 'move' | 'end', screenX?: number, screenY?: number): void

  /** Release notes bundled with the app, and whether the reminder should show. */
  releaseNotes(): Promise<ReleaseNotes>
  /** Hides the "What's new" reminder for this version. */
  markNotesSeen(): Promise<void>

  /** App updates. */
  getUpdateState(): Promise<UpdateState>
  checkForUpdates(): Promise<UpdateState>
  downloadUpdate(): Promise<void>
  installUpdate(): Promise<void>
  onUpdateChanged(cb: (state: UpdateState) => void): () => void
}
