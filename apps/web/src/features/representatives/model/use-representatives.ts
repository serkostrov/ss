import {
  companiesService,
  queryKeys,
  representativesService,
  useSupabaseMutation,
  useSupabaseQuery,
  type Representative,
  type RepresentativeInput,
  type RepresentativesListFilters,
  type TableRow,
} from '@shared/api'
import { notify } from '@shared/lib/notify'

import type { RepresentativeFormValues } from './schemas'

function listKey(filters: RepresentativesListFilters) {
  return queryKeys.representatives.list({
    search: filters.search?.trim() || '',
    companyId: filters.companyId ?? 'all',
    active: filters.active ?? 'all',
    primary: filters.primary ?? 'all',
  })
}

const invalidateAll = [
  queryKeys.representatives.all,
  queryKeys.registrations.all,
  queryKeys.companies.all,
]

export function useRepresentatives(
  filters: RepresentativesListFilters = {},
  options?: { enabled?: boolean },
) {
  return useSupabaseQuery(listKey(filters), () => representativesService.list(filters), {
    ensureFreshSession: true,
    enabled: options?.enabled !== false,
  })
}

export function useRepresentative(id: string | null) {
  return useSupabaseQuery(
    queryKeys.representatives.detail(id ?? 'none'),
    () => {
      if (!id) return Promise.resolve(null)
      return representativesService.getById(id)
    },
    { enabled: Boolean(id), ensureFreshSession: true },
  )
}

export function useRepresentativesByCompany(companyId: string | undefined) {
  return useSupabaseQuery(
    queryKeys.representatives.byCompany(companyId ?? 'none'),
    () => {
      if (!companyId) return Promise.resolve([] as Representative[])
      return representativesService.listByCompany(companyId)
    },
    { enabled: Boolean(companyId), ensureFreshSession: true },
  )
}

export function useCompanyOptionsForReps() {
  return useSupabaseQuery(
    [...queryKeys.companies.all, 'options'] as const,
    () => companiesService.listOptions(),
    { ensureFreshSession: true, staleTime: 60_000 },
  )
}

export function useUpsertRepresentativeMutation() {
  return useSupabaseMutation((input: RepresentativeInput) => representativesService.upsert(input), {
    ensureFreshSession: true,
    invalidateKeys: [...invalidateAll, queryKeys.auth.all, queryKeys.directory.all],
    onSuccess: (_data, variables) => {
      notify.success(variables.id ? 'Представитель сохранён' : 'Представитель создан')
    },
    onError: (error) => notify.fromError(error, 'Не удалось сохранить представителя'),
  })
}

export function useSetPrimaryRepresentativeMutation() {
  return useSupabaseMutation((id: string) => representativesService.setPrimary(id), {
    ensureFreshSession: true,
    invalidateKeys: invalidateAll,
    onSuccess: () => notify.success('Назначен основным представителем'),
    onError: (error) => notify.fromError(error, 'Не удалось назначить основным'),
  })
}

export function useToggleRepresentativeActiveMutation() {
  return useSupabaseMutation(
    (input: { id: string; isActive: boolean }) =>
      representativesService.setActive(input.id, input.isActive),
    {
      ensureFreshSession: true,
      invalidateKeys: invalidateAll,
      onSuccess: (_data, variables) => {
        notify.success(
          variables.isActive ? 'Представитель активирован' : 'Представитель деактивирован',
        )
      },
      onError: (error) => notify.fromError(error, 'Не удалось изменить статус'),
    },
  )
}

export function useDeleteRepresentativeMutation() {
  return useSupabaseMutation((id: string) => representativesService.delete(id), {
    ensureFreshSession: true,
    invalidateKeys: invalidateAll,
    onSuccess: () => notify.success('Представитель убран из компании'),
    onError: (error) => notify.fromError(error, 'Не удалось убрать представителя из компании'),
  })
}

export function useRemoveRepresentativeFromCompanyMutation() {
  return useSupabaseMutation(
    (id: string) => representativesService.removeFromCompany(id),
    {
      ensureFreshSession: true,
      invalidateKeys: [...invalidateAll, queryKeys.staff.all, queryKeys.registrations.all],
      onSuccess: () => notify.success('Представитель отвязан от компании'),
      onError: (error) => notify.fromError(error, 'Не удалось отвязать представителя от компании'),
    },
  )
}

export function useMemberAssignCandidates(companyId: string | undefined, search = '') {
  return useSupabaseQuery(
    [
      ...queryKeys.representatives.byCompany(companyId ?? 'none'),
      'assign-candidates',
      search,
    ] as const,
    () => {
      if (!companyId) return Promise.resolve([])
      return representativesService.listAssignCandidates(companyId, search)
    },
    {
      enabled: Boolean(companyId),
      ensureFreshSession: true,
      staleTime: 15_000,
      meta: { suppressErrorToast: true },
    },
  )
}

export function useAssignMemberToCompanyMutation(companyId: string) {
  return useSupabaseMutation(
    (input: {
      userId: string
      userRole: TableRow<'users'>['role']
      isPrimary?: boolean
      position?: string | null
    }) =>
      representativesService.assignMember({
        userId: input.userId,
        companyId,
        role: input.userRole,
        isPrimary: input.isPrimary,
        position: input.position,
      }),
    {
      ensureFreshSession: true,
      invalidateKeys: [...invalidateAll, queryKeys.staff.all],
      onSuccess: () => notify.success('Участник добавлен в компанию'),
      onError: (error) => notify.fromError(error, 'Не удалось добавить участника'),
    },
  )
}

export function toRepresentativeInput(
  values: RepresentativeFormValues,
  representative?: Representative | null,
): RepresentativeInput {
  const telegram = (values.telegramUsername ?? '').trim().replace(/^@+/, '')
  return {
    id: representative?.id,
    company_id: values.companyId,
    full_name: values.fullName,
    position: values.position || null,
    phone: values.phone || null,
    email: values.email || null,
    telegram_username: telegram || null,
    max_username: null,
    pd_consent: true,
    is_primary: values.isPrimary,
    is_active: values.isActive,
    show_contacts_to_members:
      representative && values.showContactsToMembers !== representative.show_contacts_to_members
        ? values.showContactsToMembers
        : undefined,
  }
}

export type { Representative }
