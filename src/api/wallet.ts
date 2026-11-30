import api from '@/lib/api'
import type {
  WalletBalanceResponse,
  WalletPackagesResponse,
  WalletTopUpRequest,
  WalletTopUpResponse,
} from '@/types'

export const walletApi = {
  /**
   * Requires JWT. Returns user's coin balance and top-up packages.
   */
  getBalance: async (): Promise<WalletBalanceResponse> => {
    const response = await api.get<WalletBalanceResponse>('/api/wallet/balance')
    return response.data
  },

  /**
   * Public endpoint (no JWT required). Returns available top-up packages.
   */
  getPackages: async (): Promise<WalletPackagesResponse> => {
    const response = await api.get<WalletPackagesResponse>('/api/wallet/packages')
    return response.data
  },

  /**
   * Requires JWT. Top up coins using a packageId and idempotent requestId.
   * Only packageId and requestId are sent; amount and coins are resolved by the server.
   */
  topUp: async (data: WalletTopUpRequest): Promise<WalletTopUpResponse> => {
    const response = await api.post<WalletTopUpResponse>('/api/wallet/topup', {
      packageId: data.packageId,
      requestId: data.requestId,
    })
    return response.data
  },
}
