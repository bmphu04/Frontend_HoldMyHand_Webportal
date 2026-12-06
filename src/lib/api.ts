import axios from 'axios'
import { useAuthStore } from '@/stores/authStore'

let refreshPromise: Promise<void> | null = null
let sessionExpired = false
const MAX_CONCURRENT_QUEUED_REQUESTS = 4
let activeQueuedRequests = 0
const queuedRequestResolvers: Array<() => void> = []

function acquireRequestSlot(): Promise<void> {
  if (activeQueuedRequests < MAX_CONCURRENT_QUEUED_REQUESTS) {
    activeQueuedRequests += 1
    return Promise.resolve()
  }

  return new Promise<void>((resolve) => {
    queuedRequestResolvers.push(() => {
      activeQueuedRequests += 1
      resolve()
    })
  })
}

function releaseRequestSlot() {
  activeQueuedRequests -= 1
  queuedRequestResolvers.shift()?.()
}

export async function queueApiRequest<T>(request: () => Promise<T>): Promise<T> {
  await acquireRequestSlot()
  try {
    return await request()
  } finally {
    releaseRequestSlot()
  }
}

function refreshAccessTokenOnce() {
  if (!refreshPromise) {
    refreshPromise = useAuthStore.getState().refreshAccessToken().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

async function expireSession() {
  if (sessionExpired) return
  sessionExpired = true
  await useAuthStore.getState().logout()
  window.location.href = '/login'
}

const API_BASE_URL = import.meta.env.VITE_API_URL

if (!API_BASE_URL) {
  throw new Error('VITE_API_URL is not configured')
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const isLoginOrRefresh =
    config.url?.includes('/api/auth/login') ||
    config.url?.includes('/api/auth/refresh') ||
    config.url?.includes('/api/auth/register')
  if (isLoginOrRefresh) {
    delete config.headers.Authorization
    return config
  }

  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      const isAuthRequest = error.config?.url?.includes('/api/auth/')
      if (isAuthRequest) {
        return Promise.reject(error)
      }

      const refreshToken = useAuthStore.getState().refreshToken
      if (!error.config || error.config._retry) {
        return Promise.reject(error)
      }

      if (!refreshToken) {
        await expireSession()
        return Promise.reject(error)
      }

      error.config._retry = true
      try {
        await refreshAccessTokenOnce()
        sessionExpired = false
        error.config.headers.Authorization = `Bearer ${useAuthStore.getState().accessToken}`
        return api.request(error.config)
      } catch (refreshError) {
        const refreshStatus = axios.isAxiosError(refreshError)
          ? refreshError.response?.status
          : undefined
        if (refreshStatus === 400 || refreshStatus === 401 || refreshStatus === 403) {
          await expireSession()
        }
        return Promise.reject(refreshError)
      }
    }
    return Promise.reject(error)
  }
)

export default api
