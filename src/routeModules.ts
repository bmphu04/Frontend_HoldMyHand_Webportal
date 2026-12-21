type RouteModule = () => Promise<{ default: React.ComponentType<any> }>

export const routeModules = {
  login: () => import('./pages/auth/Login'),
  register: () => import('./pages/auth/Register'),
  landingHome: () => import('./pages/portal/LandingHome'),
  transaction: () => import('./pages/transaction/Transaction'),

  portalLayout: () => import('./components/layout/PortalLayout'),
  portalHome: () => import('./pages/portal/Home'),
  portalHistory: () => import('./pages/portal/History'),
  portalRanking: () => import('./pages/portal/Ranking'),
  portalAchievements: () => import('./pages/portal/Achievements'),
  portalTransactions: () => import('./pages/portal/Transactions'),

  adminLayout: () => import('./components/layout/Layout'),
  adminDashboard: () => import('./pages/admin/Dashboard'),
  accountManagement: () => import('./pages/admin/AccountManagement'),
  auditLogs: () => import('./pages/admin/AuditLogs'),
  coinPackages: () => import('./pages/admin/CoinPackages'),
  purchaseTransactions: () => import('./pages/admin/PurchaseTransactions'),
  walletTransactions: () => import('./pages/admin/WalletTransactions'),
  skinManagement: () => import('./pages/admin/SkinManagement'),

  moderatorLayout: () => import('./components/layout/ModeratorLayout'),
  moderatorDashboard: () => import('./pages/moderator/Dashboard'),
  moderatorRooms: () => import('./pages/moderator/ActiveRooms'),
  characterStats: () => import('./pages/moderator/CharacterStats'),
  questManagement: () => import('./pages/moderator/QuestManagement'),
  questDetail: () => import('./pages/moderator/QuestDetail'),
  achievementManagement: () => import('./pages/moderator/AchievementManagement'),
  clientLogs: () => import('./pages/moderator/ClientLogs'),
  supportReports: () => import('./pages/moderator/SupportReports'),
} satisfies Record<string, RouteModule>

const preloaders: Record<string, RouteModule> = {
  '/': routeModules.landingHome,
  '/login': routeModules.login,
  '/register': routeModules.register,
  '/transaction': routeModules.transaction,
  '/portal': routeModules.portalHome,
  '/portal/history': routeModules.portalHistory,
  '/portal/ranking': routeModules.portalRanking,
  '/portal/achievements': routeModules.portalAchievements,
  '/portal/transactions': routeModules.portalTransactions,
  '/admin': routeModules.adminDashboard,
  '/admin/accounts': routeModules.accountManagement,
  '/admin/audit-logs': routeModules.auditLogs,
  '/admin/coin-packages': routeModules.coinPackages,
  '/admin/purchases': routeModules.purchaseTransactions,
  '/admin/wallet-transactions': routeModules.walletTransactions,
  '/admin/skins': routeModules.skinManagement,
  '/moderator': routeModules.moderatorDashboard,
  '/moderator/characters': routeModules.characterStats,
  '/moderator/rooms': routeModules.moderatorRooms,
  '/moderator/quests': routeModules.questManagement,
  '/moderator/achievements': routeModules.achievementManagement,
  '/moderator/logs': routeModules.clientLogs,
  '/moderator/reports': routeModules.supportReports,
}

const dataPrefetchers: Record<string, () => Promise<unknown>> = {
  '/portal': async () => {
    const { gameApi } = await import('./api/game')
    await Promise.allSettled([
      gameApi.getMyStats(),
      gameApi.getMyMatches({ page: 1, pageSize: 20 }),
      gameApi.getMyRanking(),
    ])
  },
  '/portal/history': async () => {
    const { gameApi } = await import('./api/game')
    await Promise.allSettled([
      gameApi.getMyStats(),
      gameApi.getMyMatches({ page: 1, limit: 10 }),
    ])
  },
  '/portal/ranking': async () => {
    const { gameApi } = await import('./api/game')
    await Promise.allSettled([
      gameApi.getRankingOverview(),
      gameApi.getFullGameRanking({ page: 1, limit: 10 }),
    ])
  },
  '/portal/achievements': async () => {
    const { achievementsApi } = await import('./api/achievements')
    await achievementsApi.getMine()
  },
  '/admin': async () => {
    const [{ accountsApi }, { adminFinanceApi }] = await Promise.all([
      import('./api/accounts'),
      import('./api/adminFinance'),
    ])
    await Promise.allSettled([
      accountsApi.getAll(),
      accountsApi.getLogs(),
      adminFinanceApi.getRevenue('month'),
    ])
  },
  '/admin/accounts': async () => {
    const { accountsApi } = await import('./api/accounts')
    await accountsApi.getAll()
  },
  '/moderator': async () => {
    const [{ charactersApi }, { chaptersApi }, { questsApi }] = await Promise.all([
      import('./api/characters'),
      import('./api/chapters'),
      import('./api/quests'),
    ])
    await Promise.allSettled([
      charactersApi.getAll(),
      chaptersApi.getAll(),
      questsApi.getAll({ page: 1, pageSize: 1 }),
    ])
  },
  '/moderator/characters': async () => {
    const { charactersApi } = await import('./api/characters')
    await charactersApi.getAll()
  },
  '/moderator/quests': async () => {
    const { chaptersApi } = await import('./api/chapters')
    await chaptersApi.getAll()
  },
  '/moderator/achievements': async () => {
    const { achievementsApi } = await import('./api/achievements')
    await Promise.allSettled([achievementsApi.getAll(), achievementsApi.getStats()])
  },
}

/** Start downloading a route chunk and its cached GET data before navigation. */
export function preloadRoute(path: string): void {
  void preloaders[path]?.()
  const prefetchData = dataPrefetchers[path]
  if (prefetchData) void prefetchData().catch(() => undefined)
}
