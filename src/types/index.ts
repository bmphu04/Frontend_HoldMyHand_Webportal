// ─── Auth ───────────────────────────────────────────────────────

export interface User {
  userId: string
  username: string
  email: string
  role: 'Admin' | 'Moderator' | 'Player'
  displayName?: string
  avatarUrl?: string
  sessionId?: string
}

export interface LoginRequest {
  username: string
  password: string
}

export interface RegisterRequest {
  username: string
  email: string
  password: string
  displayName: string
}

export interface LoginResponse {
  accessToken: string
  refreshToken: string
  sessionId: string
  userId: string
  username: string
  email: string
  role: 'Admin' | 'Moderator' | 'Player'
  displayName?: string
  avatarUrl?: string
}

export interface RegisterResponse {
  userId: string
  username: string
  email: string
  displayName: string
  message: string
}

export interface TokenResponse {
  accessToken: string
  refreshToken: string
}

// ─── Account (Admin) ────────────────────────────────────────────

export interface Account {
  id: string
  username: string
  email: string
  role: 'Admin' | 'Moderator' | 'Player'
  isActive: boolean
  isBanned: boolean
  banReason?: string
  displayName?: string
  avatarUrl?: string
  createdAt: string
  lastLoginAt?: string
}

export interface CreateAccountRequest {
  username: string
  email: string
  password: string
  role: 'Admin' | 'Moderator' | 'Player'
}

export interface UpdateAccountRequest {
  email?: string
  displayName?: string
  avatarUrl?: string
  isActive?: boolean
}

export interface BanAccountRequest {
  reason: string
}

// ─── Profile (Web Portal) ───────────────────────────────────────

export interface ProfileResponse {
  userId: string
  username: string
  email: string
  role: 'Admin' | 'Moderator' | 'Player'
  displayName?: string
  avatarUrl?: string
  totalPlaytimeMin: number
  createdAt: string
  lastLoginAt?: string
}

export interface UpdateProfileRequest {
  displayName?: string
  avatarUrl?: string
  currentPassword?: string
  newPassword?: string
}

export interface GameHistoryItem {
  sessionId: string
  lobbyCode: string
  chapterId?: string
  role: string
  status: 'Active' | 'Completed' | 'Abandoned'
  startedAt: string
  endedAt?: string
  durationMin?: number
  totalScore: number
}

export interface GameHistoryResponse {
  totalGames: number
  completedGames: number
  abandonedGames: number
  totalScore: number
  totalPlaytimeMin: number
  recentGames: GameHistoryItem[]
}

// ─── Active Rooms ───────────────────────────────────────────────

export interface ActiveRoom {
  lobbyCode: string
  player1Id: string
  player2Id?: string
  player1Username?: string
  player2Username?: string
  status: 'Waiting' | 'Ready' | 'InGame' | 'Finished'
  chapterId?: string
  createdAt: string
}

export interface LiveRoomPlayer {
  accountId?: string
  userId?: string
  username?: string
  displayName?: string
  role?: 'Dad' | 'Child' | string
}

export interface AdminLiveRoom {
  id?: string
  sessionId?: string
  lobbyCode: string
  status: string
  isStale?: boolean
  stale?: boolean
  players?: LiveRoomPlayer[]
  dad?: LiveRoomPlayer | null
  child?: LiveRoomPlayer | null
  dadUsername?: string
  childUsername?: string
  player1Username?: string
  player2Username?: string
  chapterId?: string
  chapterName?: string
  currentChapter?: string
  currentScene?: string
  scene?: string
  elapsedSeconds?: number
  playedSeconds?: number
  durationSeconds?: number
  startedAt?: string
  createdAt?: string
  lastHeartbeatAt?: string
  updatedAt?: string
}

export interface AdminLiveRoomsResponse {
  rooms?: AdminLiveRoom[]
  items?: AdminLiveRoom[]
  activeRooms?: AdminLiveRoom[]
  playing?: AdminLiveRoom[]
  waiting?: AdminLiveRoom[]
  summary?: {
    total?: number
    inGame?: number
    playing?: number
    waiting?: number
    stale?: number
    playersInRooms?: number
  }
  timestamp?: string
  serverTime?: string
}

// ─── Admin UGS Lobbies ──────────────────────────────────────────

export interface UgsDataValue {
  value?: string
  visibility?: string
}

export interface UgsLobbyConnection {
  status?: string
  state?: string
  inGame?: boolean
  sessionId?: string | null
  currentScene?: string | null
  lastActivityAt?: string | null
  role?: string | null
  sessionRole?: string | null
  secondsSinceLastHeartbeat?: number | null
  secondsSinceLastPing?: number | null
  lastPing?: string | null
  inUgsLobby?: boolean
  appOnline?: boolean
  username?: string | null
  displayName?: string | null
  missingPlayers?: UgsLobbyPlayer[]
  [key: string]: unknown
}

export interface UgsLobbyPlayer {
  id?: string
  playerId?: string
  accountId?: string
  username?: string
  displayName?: string
  role?: string
  isHost?: boolean
  joined?: string
  lastUpdated?: string
  connection?: UgsLobbyConnection
  data?: Record<string, UgsDataValue | string | number | boolean | null>
  [key: string]: unknown
}

export interface UgsLobby {
  id?: string
  lobbyId?: string
  lobbyCode?: string
  name?: string
  hostId?: string
  maxPlayers?: number
  availableSlots?: number
  playerCount?: number
  playersCount?: number
  isPrivate?: boolean
  isLocked?: boolean
  hasPassword?: boolean
  status?: string
  connection?: UgsLobbyConnection
  players?: UgsLobbyPlayer[]
  missingPlayers?: UgsLobbyPlayer[]
  data?: Record<string, UgsDataValue | string | number | boolean | null>
  created?: string
  createdAt?: string
  lastUpdated?: string
  updatedAt?: string
  [key: string]: unknown
}

export interface UgsLobbiesResponse {
  lobbies?: UgsLobby[]
  results?: UgsLobby[]
  items?: UgsLobby[]
  data?: UgsLobby[]
  total?: number
  count?: number
  summary?: {
    playing?: number
    lobbiesWithIssues?: number
    disconnectedPlayers?: number
    unstablePlayers?: number
    [key: string]: unknown
  }
  thresholds?: {
    connectedSeconds?: number
    unstableSeconds?: number
    disconnectedSeconds?: number
    [key: string]: unknown
  }
}

// ─── Lobby ──────────────────────────────────────────────────────

export interface Lobby {
  lobbyCode: string
  player1Id: string
  player2Id?: string
  dadUserId: string
  childUserId?: string
  status: string
  chapterId?: string
  createdAt: string
}

// ─── Game Logs (Admin Audit) ────────────────────────────────────

export interface ModActionLog {
  id: string
  adminId: string
  targetType: string
  targetId: string
  action: string
  createdAt: string
}

// ─── Game Content ───────────────────────────────────────────────

export interface Character {
  id: string
  name: string
  role?: 'Dad' | 'Child'
  physicsType?: 'Platformer' | 'Shooter' | string
  primaryStatName?: string
  isActive: boolean
  attributes?: CharacterAttribute[]
  combatAbilities?: CharacterCombatAbility[]
  movement?: CharacterMovement
}

export interface CharacterAttribute {
  statName: string
  minValue: number
  maxValue: number
  startingValue: number
  regenRate: number
  regenDelay: number
  eventFlags: number
}

export interface CharacterCombatAbility {
  name: string
  effect: string
  cooldownSec: number
}

export interface CharacterMovement {
  moveSpeed?: number
  sprintSpeed?: number
  rotationSmoothingTime?: number
  speedChangeRate?: number
  forceDecayRate?: number
  gravity?: number
  jumpHeight?: number
  groundedOffset?: number
  groundedRadius?: number
  slopeForce?: number
  slopeForceRayLength?: number
}

export interface Chapter {
  id: string
  name: string
  theme: string
  orderIndex: number
  description: string
  isActive?: boolean
  scene?: string
  params?: LevelParam[]
}

export interface Quest {
  id: string
  name: string
  questType: string
  description: string
  orderIndex: number
  chapterId: string
  isActive?: boolean
  questKey?: string
  params?: LevelParam[]
  slug?: string
  objectives?: QuestObjective[]
  goals?: QuestObjective[]
  rewards?: QuestRewards
  expReward?: number
  experienceReward?: number
  goldReward?: number
  createdAt?: string
  updatedAt?: string
}

export interface LevelParam {
  key: string
  label: string
  unit?: string
  description?: string
  default: number
  min: number
  max: number
  value: number
  overridden?: boolean
}

// ─── Achievements (Admin / Moderator) ──────────────────────────

export interface AchievementStatDefinition {
  id?: string
  key?: string
  statKey?: string
  name?: string
  label?: string
  description?: string
  unit?: string
  valueType?: string
  [key: string]: unknown
}

export interface AchievementCondition {
  statKey?: string
  key?: string
  threshold?: number
  targetValue?: number
  requiredValue?: number
  value?: number
  [key: string]: unknown
}

export interface Achievement {
  id: string
  key?: string
  code?: string
  name?: string
  title?: string
  description?: string
  iconUrl?: string
  icon?: string
  statKey?: string
  threshold?: number
  targetValue?: number
  requiredValue?: number
  condition?: AchievementCondition
  isActive?: boolean
  isHidden?: boolean
  hidden?: boolean
  isSecret?: boolean
  unlockedCount?: number
  unlockCount?: number
  awardedCount?: number
  createdAt?: string
  updatedAt?: string
  [key: string]: unknown
}

export interface QuestObjective {
  id?: string
  name?: string
  title?: string
  description?: string
  orderIndex?: number
}

export interface QuestRewards {
  exp?: number
  experience?: number
  gold?: number
}

// ─── Wallet & Top-Up ────────────────────────────────────────────

export interface WalletPackage {
  packageId: string
  name: string
  amountVnd: number
  coins: number
  bonusCoins?: number
  isActive: boolean
  sortOrder: number
  createdAt?: string
  updatedAt?: string
}

export interface CreateCoinPackageRequest {
  packageId: string
  name: string
  amountVnd: number
  coins: number
  sortOrder: number
}

export interface UpdateCoinPackageRequest {
  name?: string
  amountVnd?: number
  coins?: number
  sortOrder?: number
  isActive?: boolean
}

export interface WalletPackagesResponse {
  packages: WalletPackage[]
  sandboxEnabled?: boolean
  paymentEnabled?: boolean
}

export interface WalletBalanceResponse {
  balance?: number
  coins?: number
  coinBalance?: number
  packages?: WalletPackage[]
  sandboxEnabled?: boolean
  paymentEnabled?: boolean
}

export interface WalletOrderResponse {
  orderCode: string
  qrUrl?: string
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED' | 'FAILED' | string
  packageId?: string
  packageName?: string
  amountVnd?: number
  coins?: number
  balance?: number
  newBalance?: number
  transactionId?: string
  expiresAt?: string
  bankName?: string
  accountNumber?: string
  accountName?: string
  transferContent?: string
}

export interface WalletOrderBank {
  code: string
  accountNumber: string
  accountName: string
}

export interface WalletOrderHistoryItem {
  orderId: string
  orderCode: string
  packageId: string
  amountVnd: number
  coins: number
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED' | 'FAILED' | string
  createdAt: string
  expiresAt?: string | null
  paidAt?: string | null
  transferContent?: string
  qrUrl?: string
  bank?: WalletOrderBank | null
}

export interface WalletOrdersResponse {
  orders: WalletOrderHistoryItem[]
}

export interface WalletTopUpRequest {
  packageId: string
  requestId: string
}

export interface WalletTopUpResponse {
  coins: number
  transactionId: string
}

export type AdminTransactionType = 'ALL' | 'TOP_UP' | 'SKIN_PURCHASE' | string

export interface AdminTransaction {
  id?: string
  transactionId?: string
  type?: AdminTransactionType
  transactionType?: AdminTransactionType
  displayName?: string
  username?: string
  account?: {
    accountId?: string
    username?: string
    displayName?: string
    avatarUrl?: string | null
  } | null
  skinId?: string
  skinName?: string
  packageId?: string
  packageName?: string
  amountVnd?: number
  amount?: number
  coins?: number
  status?: string
  createdAt?: string
  occurredAt?: string
}

export interface AdminTransactionSummary {
  totalTransactions?: number
  totalRevenueVnd?: number
  totalAmountVnd?: number
  totalTopUps?: number
  totalSkinPurchases?: number
  totalCoins?: number
}

export interface AdminTransactionsResponse {
  items: AdminTransaction[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  summary: AdminTransactionSummary
}

export interface StoreStatItem {
  id?: string
  skinId?: string
  packageId?: string
  name?: string
  skinName?: string
  packageName?: string
  purchaseCount?: number
  count?: number
  quantity?: number
  revenueVnd?: number
  totalAmountVnd?: number
  coins?: number
  purchases?: number
}

export interface AdminStoreStats {
  skins: StoreStatItem[]
  packages: StoreStatItem[]
}

export type RevenueGroupBy = 'day' | 'week' | 'month'

export interface RevenuePoint {
  period?: string
  date?: string
  label?: string
  revenueVnd?: number
  revenue?: number
  amountVnd?: number
}

export interface TopPayer {
  username?: string
  displayName?: string
  totalVnd?: number
  revenueVnd?: number
  amountVnd?: number
  transactionCount?: number
  count?: number
}

export interface AdminRevenueStats {
  totalRevenueVnd: number
  arppu: number
  changePercent: number | null
  payingUsers: number
  totalPlayers?: number
  chart: RevenuePoint[]
  topSkins: StoreStatItem[]
  topPayers: TopPayer[]
}

// ─── Admin Purchase & Wallet Transactions ───────────────────────

export interface AdminTxAccount {
  accountId?: string
  username?: string
  displayName?: string
}

export interface AdminPurchaseSkinStat {
  skinId: string
  skinName?: string
  role?: 'Dad' | 'Child' | string
  count: number
  coinsSpent: number
}

export interface AdminPurchaseItem {
  transactionId: string
  status: string
  account?: AdminTxAccount | null
  skinId: string
  skinName?: string
  skinRole?: 'Dad' | 'Child' | string
  price: number
  balanceAfter?: number | null
  createdAt: string
}

export interface AdminPurchasesResponse {
  summary: {
    purchaseCount: number
    coinsSpent: number
    uniqueBuyers: number
    bySkin: AdminPurchaseSkinStat[]
  }
  page: number
  limit: number
  total: number
  totalPages: number
  items: AdminPurchaseItem[]
}

export interface AdminWalletTypeSummary {
  count: number
  coins: number
  amountVnd: number
  uniqueAccounts: number
}

export interface AdminWalletTransactionItem {
  transactionId: string
  type: 'TOPUP' | 'ADJUSTMENT' | string
  status: string
  account?: AdminTxAccount | null
  amount: number
  balanceAfter?: number | null
  amountVnd?: number | null
  packageId?: string | null
  reason?: string | null
  admin?: AdminTxAccount | string | null
  createdAt: string
}

export interface AdminWalletTransactionsResponse {
  summary: {
    byType?: Record<string, AdminWalletTypeSummary>
    revenueVnd: number
    topupCount: number
    payingUsers: number
    coinsIssued: number
    coinsAdjusted: number
    adjustmentCount: number
  }
  page: number
  limit: number
  total: number
  totalPages: number
  items: AdminWalletTransactionItem[]
}

// ─── Player Game Stats & Matches ────────────────────────────────

export interface PlayerBestChapterTime {
  chapterId?: string
  chapterName?: string
  name?: string
  scene?: string
  orderIndex?: number
  bestTimeSec?: number | null
  bestTimeSeconds?: number
  bestDurationSeconds?: number
  clears?: number
}

export interface PlayerStatsResponse {
  profileId?: string
  displayName?: string
  totalMatches?: number
  totalGames?: number
  completedMatches?: number
  completedGames?: number
  abandonedMatches?: number
  abandonedGames?: number
  abortedMatches?: number
  cancelledMatches?: number
  activeMatches?: number
  completionRate?: number
  totalOnlineSec?: number
  totalOnlineSeconds?: number
  totalPlaytimeSeconds?: number
  totalPlaytimeMin?: number
  bestTimes?: PlayerBestChapterTime[]
  chapterBestTimes?: PlayerBestChapterTime[]
  bestChapterTimes?: PlayerBestChapterTime[]
  chaptersCleared?: number
  totalChapterClears?: number
  fullGameClears?: number
  bestFullGameTimeSec?: number | null
  firstPlayedAt?: string
  lastPlayedAt?: string
}

export interface PlayerMatchPartner {
  profileId?: string
  accountId?: string
  displayName?: string
  avatarUrl?: string
  role?: string
  lastPing?: string
}

export interface PlayerMatchStartChapter {
  chapterId?: string
  scene?: string
  name?: string
}

export interface PlayerMatchItem {
  id?: string
  sessionId?: string
  matchId?: string
  lobbyCode?: string
  chapterId?: string
  chapterName?: string
  scene?: string
  role?: string
  myRole?: string
  partner?: PlayerMatchPartner
  startChapter?: PlayerMatchStartChapter
  partnerUsername?: string
  partnerDisplayName?: string
  status?: string
  startedAt?: string
  endedAt?: string
  createdAt?: string
  durationSec?: number
  durationSeconds?: number
  totalDurationSeconds?: number
  durationMin?: number
  chaptersCompleted?: number
  chapterTimeSec?: number
  fullRun?: boolean
  fullRunTimeSec?: number | null
  totalScore?: number
  score?: number
}

export interface PlayerMatchesResponse {
  items?: PlayerMatchItem[]
  matches?: PlayerMatchItem[]
  data?: PlayerMatchItem[]
  totalCount?: number
  total?: number
  page?: number
  limit?: number
  pageSize?: number
  totalPages?: number
}

export interface MatchChapterDetail {
  chapterId?: string
  chapterName?: string
  name?: string
  scene?: string
  orderIndex?: number
  status?: string
  durationSec?: number
  durationSeconds?: number
  timeSeconds?: number
  timeSource?: string
  completedAt?: string
  startedAt?: string
  endedAt?: string
  stats?: Record<string, unknown>
  metrics?: Record<string, unknown>
  [key: string]: unknown
}

export interface MatchQuestDetail {
  questId?: string
  id?: string
  name?: string
  title?: string
  chapterId?: string
  chapterName?: string
  status?: string
  completed?: boolean
  isCompleted?: boolean
  completedAt?: string
  progress?: number
  target?: number
  [key: string]: unknown
}

export interface PlayerMatchDetailResponse {
  id?: string
  sessionId?: string
  matchId?: string
  lobbyCode?: string
  status?: string
  role?: string
  myRole?: string
  partner?: PlayerMatchPartner
  players?: PlayerMatchPartner[]
  startChapter?: PlayerMatchStartChapter
  currentChapter?: PlayerMatchStartChapter
  startedAt?: string
  endedAt?: string
  durationSec?: number
  durationSeconds?: number
  totalDurationSeconds?: number
  fullGameDurationSeconds?: number
  lastActivityAt?: string
  fullRun?: boolean
  fullRunTimeSec?: number | null
  dad?: RankingPairPlayer
  child?: RankingPairPlayer
  dadUsername?: string
  childUsername?: string
  chapters?: MatchChapterDetail[]
  stages?: MatchChapterDetail[]
  chapterStats?: MatchChapterDetail[]
  totals?: Record<string, unknown>
  totalStats?: Record<string, unknown>
  summary?: Record<string, unknown>
  stats?: Record<string, unknown>
  quests?: MatchQuestDetail[]
  questProgress?: MatchQuestDetail[]
  [key: string]: unknown
}

export interface RankingPairPlayer {
  accountId?: string
  userId?: string
  username?: string
  displayName?: string
  avatarUrl?: string
}

export interface RankingEntry {
  rank?: number
  pairKey?: string
  dad?: RankingPairPlayer
  child?: RankingPairPlayer
  dadUsername?: string
  dadDisplayName?: string
  childUsername?: string
  childDisplayName?: string
  bestTimeSec?: number
  bestTimeSeconds?: number
  durationSeconds?: number
  totalTimeSeconds?: number
  timeSeconds?: number
  clears?: number
  achievedAt?: string
  completedAt?: string
  endedAt?: string
  sessionId?: string
}

export interface RankingChapterInfo {
  chapterId: string
  scene: string
  name: string
  orderIndex: number
}

export interface RankingOverviewChapter extends RankingChapterInfo {
  totalPairs: number
  top: RankingEntry[]
}

export interface RankingOverviewResponse {
  fullGame: {
    totalPairs: number
    top: RankingEntry[]
  }
  chapters: RankingOverviewChapter[]
}

export interface RankingPaginatedResponse {
  type: 'fullGame' | 'chapter' | string
  chapters?: RankingChapterInfo[]
  chapter?: RankingChapterInfo
  page: number
  limit: number
  total: number
  totalPages: number
  items: RankingEntry[]
}

export interface PlayerRankingMeEntry {
  rank?: number | null
  totalPairs?: number
  bestTimeSec?: number | null
  bestTimeSeconds?: number | null
  durationSeconds?: number | null
  dad?: RankingPairPlayer
  child?: RankingPairPlayer
  dadUsername?: string
  childUsername?: string
  partnerUsername?: string | null
  role?: string | null
  chapterId?: string
  scene?: string
  name?: string
}

export interface PlayerRankingMeResponse {
  fullGame?: PlayerRankingMeEntry | null
  chapters?: PlayerRankingMeEntry[]
  fullGameRank?: number | null
  rank?: number | null
  bestTimeSec?: number | null
  bestTimeSeconds?: number | null
  partnerUsername?: string | null
  role?: string | null
}

// ─── API Helpers ────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export interface ApiError {
  message: string
  statusCode?: number
  errors?: string[]
}

