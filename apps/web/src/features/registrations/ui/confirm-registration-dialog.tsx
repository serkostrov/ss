import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Link2, UserPlus, X } from 'lucide-react'

import type { CompanyOption, RegistrationApplication, RepresentativeOption } from '@shared/api'
import { normalizeInnDigits } from '@shared/api'
import { cn } from '@shared/lib/utils'
import {
  Button,
  Checkbox,
  FormField,
  Input,
  Label,
  Modal,
  Popover,
  PopoverAnchor,
  PopoverContent,
  Spinner,
} from '@shared/ui'

import { confirmRegistrationSchema, type ConfirmRegistrationFormValues } from '../model/schemas'
import {
  useCompanyByInn,
  useCompanyOptions,
  useConfirmRegistrationMutation,
  useRepresentativeOptions,
} from '../model/use-registrations'

type ConfirmRegistrationDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  application: RegistrationApplication
  onSuccess?: () => void
}

function buildDefaults(application: RegistrationApplication): ConfirmRegistrationFormValues {
  return {
    mode: 'create',
    representativeId: undefined,
    companyMode: application.company_inn_hint
      ? 'existing'
      : application.company_name_hint
        ? 'new'
        : 'existing',
    companyId: undefined,
    companyName: application.company_name_hint ?? '',
    companyInn: application.company_inn_hint ?? '',
    fullName: application.full_name ?? '',
    position: application.position_hint ?? '',
    phone: application.phone ?? '',
    email: application.email ?? '',
    telegramUsername: application.telegram_username ?? '',
    isPrimary: true,
  }
}

function useDebouncedValue(value: string, delayMs = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}

type SearchableOption = {
  id: string
  primary: string
  secondary?: string | null
  highlighted?: boolean
  badge?: string | null
}

type SearchablePickerProps = {
  label: string
  required?: boolean
  error?: string
  value?: string
  selectedOption?: SearchableOption | null
  placeholder: string
  emptyText: string
  options: SearchableOption[]
  isLoading?: boolean
  search: string
  onSearchChange: (value: string) => void
  onChange: (id: string) => void
}

function SearchablePicker({
  label,
  required,
  error,
  value,
  selectedOption,
  placeholder,
  emptyText,
  options,
  isLoading,
  search,
  onSearchChange,
  onChange,
}: SearchablePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const selected = useMemo(() => {
    if (!value) return null
    return options.find((item) => item.id === value) ?? selectedOption ?? null
  }, [options, selectedOption, value])

  const listOptions = useMemo(() => {
    if (!selected || options.some((item) => item.id === selected.id)) return options
    return [selected, ...options]
  }, [options, selected])

  useEffect(() => {
    if (!open) onSearchChange('')
  }, [open, onSearchChange])

  const displayValue = open
    ? search
    : selected
      ? selected.secondary
        ? `${selected.primary} · ${selected.secondary}`
        : selected.primary
      : ''

  const pick = (id: string) => {
    onChange(id)
    onSearchChange('')
    setOpen(false)
  }

  return (
    <FormField label={label} required={required} error={error}>
      <Popover modal open={open} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <div
            className={cn(
              'border-input flex h-9 w-full items-center rounded-md border bg-transparent shadow-xs transition-shadow',
              open && 'ring-ring ring-2',
              error && 'border-destructive',
            )}
          >
            <input
              ref={inputRef}
              value={displayValue}
              placeholder={placeholder}
              className="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
              onFocus={() => setOpen(true)}
              onChange={(event) => {
                onSearchChange(event.target.value)
                setOpen(true)
                if (value) onChange('')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setOpen(false)
                  inputRef.current?.blur()
                }
                if (event.key === 'ArrowDown') setOpen(true)
              }}
              aria-expanded={open}
              aria-autocomplete="list"
              role="combobox"
            />
            {value && !open ? (
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground mr-0.5 inline-flex size-7 items-center justify-center rounded-md"
                aria-label="Очистить"
                onClick={() => {
                  onChange('')
                  onSearchChange('')
                  setOpen(true)
                  queueMicrotask(() => inputRef.current?.focus())
                }}
              >
                <X className="size-3.5" />
              </button>
            ) : null}
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground mr-1 inline-flex size-7 items-center justify-center rounded-md"
              aria-label={open ? 'Скрыть список' : 'Показать список'}
              onClick={() => {
                setOpen((current) => !current)
                if (!open) queueMicrotask(() => inputRef.current?.focus())
              }}
            >
              <ChevronDown
                className={cn('size-4 opacity-50 transition-transform', open && 'rotate-180')}
              />
            </button>
          </div>
        </PopoverAnchor>

        <PopoverContent
          className="p-0"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <ul className="max-h-72 overflow-y-auto overscroll-contain py-1" role="listbox">
            {isLoading ? (
              <li className="text-muted-foreground flex items-center justify-center gap-2 px-3 py-3 text-sm">
                <Spinner size="sm" />
                Поиск…
              </li>
            ) : listOptions.length === 0 ? (
              <li className="text-muted-foreground px-3 py-3 text-center text-sm">{emptyText}</li>
            ) : (
              listOptions.map((item) => {
                const active = item.id === value
                return (
                  <li key={item.id} role="option" aria-selected={active}>
                    <button
                      type="button"
                      className={cn(
                        'flex w-full items-start gap-2 px-3 py-2 text-left transition-colors',
                        item.highlighted
                          ? 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/60'
                          : 'hover:bg-accent',
                        active && !item.highlighted && 'bg-accent',
                        active && item.highlighted && 'ring-emerald-600/30 ring-1 ring-inset',
                      )}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pick(item.id)}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{item.primary}</span>
                        {item.secondary ? (
                          <span className="text-muted-foreground mt-0.5 block text-xs">
                            {item.secondary}
                          </span>
                        ) : null}
                        {item.badge ? (
                          <span className="mt-1 inline-flex rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-emerald-800 uppercase dark:text-emerald-300">
                            {item.badge}
                          </span>
                        ) : null}
                      </span>
                      {active ? <Check className="text-primary mt-0.5 size-3.5 shrink-0" /> : null}
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </PopoverContent>
      </Popover>
    </FormField>
  )
}

function mergeCompanyOptions(
  listed: CompanyOption[],
  matched: CompanyOption | null | undefined,
): CompanyOption[] {
  if (!matched) return listed
  if (listed.some((item) => item.id === matched.id)) return listed
  return [matched, ...listed]
}

export function ConfirmRegistrationDialog({
  open,
  onOpenChange,
  application,
  onSuccess,
}: ConfirmRegistrationDialogProps) {
  const [values, setValues] = useState<ConfirmRegistrationFormValues>(() =>
    buildDefaults(application),
  )
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [repSearch, setRepSearch] = useState('')
  const [companySearch, setCompanySearch] = useState('')
  const innPrefillKeyRef = useRef<string | null>(null)

  const confirmMutation = useConfirmRegistrationMutation()
  const debouncedRepSearch = useDebouncedValue(repSearch)
  const debouncedCompanySearch = useDebouncedValue(companySearch)
  const representatives = useRepresentativeOptions(debouncedRepSearch)
  const companies = useCompanyOptions(debouncedCompanySearch)
  const hintInn = normalizeInnDigits(application.company_inn_hint ?? '')
  const matchedCompany = useCompanyByInn(open ? hintInn : null)

  useEffect(() => {
    if (!open) {
      innPrefillKeyRef.current = null
      setRepSearch('')
      setCompanySearch('')
      return
    }
    setValues(buildDefaults(application))
    setFieldErrors({})
    innPrefillKeyRef.current = null
  }, [open, application])

  useEffect(() => {
    if (!open) return
    if (matchedCompany.isLoading) return

    const key = `${application.id}:${hintInn}`
    if (innPrefillKeyRef.current === key) return
    innPrefillKeyRef.current = key

    const match = matchedCompany.data
    setValues((prev) => {
      if (prev.mode !== 'create') return prev
      if (match) {
        return {
          ...prev,
          companyMode: 'existing',
          companyId: match.id,
        }
      }
      if (application.company_inn_hint || application.company_name_hint) {
        return {
          ...prev,
          companyMode: 'new',
          companyId: undefined,
        }
      }
      return prev
    })
  }, [
    open,
    application.id,
    application.company_inn_hint,
    application.company_name_hint,
    hintInn,
    matchedCompany.isLoading,
    matchedCompany.data,
  ])

  const availableReps = (representatives.data ?? []).filter((item) => !item.linkedUserId)
  const companyOptions = useMemo(
    () => mergeCompanyOptions(companies.data ?? [], matchedCompany.data),
    [companies.data, matchedCompany.data],
  )
  const matchedCompanyId = matchedCompany.data?.id

  const toRepOption = (item: RepresentativeOption): SearchableOption => {
    const highlighted = Boolean(matchedCompanyId && item.companyId === matchedCompanyId)
    return {
      id: item.id,
      primary: item.fullName,
      secondary: item.email ? `${item.companyName} · ${item.email}` : item.companyName,
      highlighted,
      badge: highlighted ? 'По ИНН заявки' : null,
    }
  }

  const toCompanyOption = (item: CompanyOption): SearchableOption => {
    const highlighted = Boolean(hintInn && item.inn && normalizeInnDigits(item.inn) === hintInn)
    return {
      id: item.id,
      primary: item.name,
      secondary: item.inn ? `ИНН ${item.inn}` : null,
      highlighted,
      badge: highlighted ? 'Совпадение по ИНН' : null,
    }
  }

  const repOptions = availableReps.map(toRepOption)
  const companyPickerOptions = companyOptions.map(toCompanyOption)
  const selectedRepresentative = availableReps.find((item) => item.id === values.representativeId)
  const selectedCompany = companyOptions.find((item) => item.id === values.companyId)

  const patch = <K extends keyof ConfirmRegistrationFormValues>(
    key: K,
    value: ConfirmRegistrationFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [key]: value }))
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const submit = async () => {
    const parsed = confirmRegistrationSchema.safeParse(values)
    if (!parsed.success) {
      const next: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form')
        if (!next[key]) next[key] = issue.message
      }
      setFieldErrors(next)
      return
    }

    await confirmMutation.mutateAsync({ application, values: parsed.data })
    onOpenChange(false)
    onSuccess?.()
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Подтвердить заявку"
      description="Привяжите существующего представителя или создайте нового."
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          <Button type="button" disabled={confirmMutation.isPending} onClick={() => void submit()}>
            {confirmMutation.isPending ? <Spinner size="sm" className="text-current" /> : null}
            Подтвердить
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {hintInn ? (
          <p className="bg-muted/60 text-muted-foreground rounded-md px-3 py-2 text-xs">
            В заявке указан ИНН <span className="text-foreground font-medium">{hintInn}</span>
            {matchedCompany.data ? (
              <>
                {' '}
                — найдена компания «{matchedCompany.data.name}», подставлена по умолчанию.
              </>
            ) : matchedCompany.isLoading ? (
              <> — ищем совпадение в справочнике…</>
            ) : (
              <> — в справочнике нет компании с таким ИНН.</>
            )}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={cn(
              'flex items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors',
              values.mode === 'link' ? 'border-primary bg-accent' : 'hover:bg-muted/60',
            )}
            onClick={() => patch('mode', 'link')}
          >
            <Link2 className="size-4 shrink-0" />
            <span>
              <span className="block font-medium">Существующий</span>
              <span className="text-muted-foreground text-xs">Привязать представителя</span>
            </span>
          </button>
          <button
            type="button"
            className={cn(
              'flex items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors',
              values.mode === 'create' ? 'border-primary bg-accent' : 'hover:bg-muted/60',
            )}
            onClick={() => patch('mode', 'create')}
          >
            <UserPlus className="size-4 shrink-0" />
            <span>
              <span className="block font-medium">Создать</span>
              <span className="text-muted-foreground text-xs">Новый представитель</span>
            </span>
          </button>
        </div>

        {values.mode === 'link' ? (
          <div className="space-y-3">
            <SearchablePicker
              label="Представитель"
              required
              error={fieldErrors.representativeId}
              value={values.representativeId}
              selectedOption={
                selectedRepresentative ? toRepOption(selectedRepresentative) : null
              }
              placeholder="Поиск по ФИО, email или телефону…"
              emptyText={
                debouncedRepSearch.trim()
                  ? 'Ничего не найдено'
                  : 'Свободных представителей нет — создайте нового.'
              }
              options={repOptions}
              isLoading={representatives.isFetching}
              search={repSearch}
              onSearchChange={setRepSearch}
              onChange={(id) => patch('representativeId', id || undefined)}
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-2">
              <Label>Компания</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={values.companyMode === 'existing' ? 'default' : 'outline'}
                  onClick={() => patch('companyMode', 'existing')}
                >
                  Существующая
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={values.companyMode === 'new' ? 'default' : 'outline'}
                  onClick={() => patch('companyMode', 'new')}
                >
                  Новая
                </Button>
              </div>
            </div>

            {values.companyMode === 'existing' ? (
              <SearchablePicker
                label="Компания"
                required
                error={fieldErrors.companyId}
                value={values.companyId}
                selectedOption={selectedCompany ? toCompanyOption(selectedCompany) : null}
                placeholder="Поиск по названию или ИНН…"
                emptyText={
                  debouncedCompanySearch.trim() ? 'Ничего не найдено' : 'Компании не найдены'
                }
                options={companyPickerOptions}
                isLoading={companies.isFetching || matchedCompany.isFetching}
                search={companySearch}
                onSearchChange={setCompanySearch}
                onChange={(id) => patch('companyId', id || undefined)}
              />
            ) : (
              <>
                <FormField label="ИНН" error={fieldErrors.companyInn}>
                  <Input
                    inputMode="numeric"
                    value={values.companyInn ?? ''}
                    onChange={(event) =>
                      patch('companyInn', event.target.value.replace(/\D/g, '').slice(0, 12))
                    }
                    placeholder="10 или 12 цифр"
                  />
                </FormField>
                <FormField label="Название компании" error={fieldErrors.companyName} required>
                  <Input
                    value={values.companyName ?? ''}
                    onChange={(event) => patch('companyName', event.target.value)}
                    placeholder="ООО «Пример»"
                  />
                </FormField>
              </>
            )}

            <FormField label="ФИО представителя" error={fieldErrors.fullName} required>
              <Input
                value={values.fullName ?? ''}
                onChange={(event) => patch('fullName', event.target.value)}
              />
            </FormField>
            <FormField label="Должность">
              <Input
                value={values.position ?? ''}
                onChange={(event) => patch('position', event.target.value)}
                placeholder="Опционально"
              />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Телефон">
                <Input
                  value={values.phone ?? ''}
                  onChange={(event) => patch('phone', event.target.value)}
                />
              </FormField>
              <FormField label="Email" error={fieldErrors.email}>
                <Input
                  value={values.email ?? ''}
                  onChange={(event) => patch('email', event.target.value)}
                />
              </FormField>
            </div>
            <FormField label="Username в Telegram" error={fieldErrors.telegramUsername}>
              <Input
                value={values.telegramUsername ?? ''}
                onChange={(event) => patch('telegramUsername', event.target.value)}
                placeholder="telegram_user"
              />
            </FormField>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={values.isPrimary}
                onCheckedChange={(checked) => patch('isPrimary', checked === true)}
              />
              Основной представитель компании
            </label>
          </div>
        )}
      </div>
    </Modal>
  )
}
