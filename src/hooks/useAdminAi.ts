import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/useAuth'
import { adminService, type AiConfigValues } from '@/services/adminService'

export function useAdminAi() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const enabled = Boolean(user?.isAdmin)
  const query = useQuery({
    queryKey: ['admin', 'ai'],
    queryFn: () => adminService.getAiOverview(),
    enabled,
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] })
  const saveConfig = useMutation({
    mutationFn: (values: Partial<AiConfigValues>) =>
      adminService.setAiConfig(values),
    onSuccess: refresh,
  })
  const setBlock = useMutation({
    mutationFn: ({ userId, blocked }: { userId: string; blocked: boolean }) =>
      adminService.setAiBlock(userId, blocked),
    onSuccess: refresh,
  })
  return {
    overview: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error as Error | null,
    saveConfig,
    setBlock,
  }
}
