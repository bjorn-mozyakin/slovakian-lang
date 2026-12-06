import { useCallback, useEffect, useState } from 'react'
import { readJson, writeJson, STORAGE_KEYS } from '../services/localStorageKeys'
import type { WordSet } from '../entities/types'

/** Выбор наборов для тренировки — персистентен между раундами до явного изменения. */
export function useSelectedWordSets(allSets: WordSet[]) {
  const [selectedIds, setSelectedIds] = useState<string[] | null>(() =>
    readJson<string[] | null>(STORAGE_KEYS.selectedWordSetIds, null),
  )

  // null означает "ещё не выбирали" → по умолчанию все наборы
  const effectiveIds = selectedIds ?? allSets.map((s) => s.id)

  // Наборы пересоздаются под новыми id при переименовании/разбиении (пресеты
  // в seed.ts меняются целиком, со старыми id ничего общего) — явный выбор
  // пользователя иначе навсегда "отставал" бы от каталога: старые id тут же
  // отфильтровываются как несуществующие, а новые никогда не появлялись бы
  // в списке сами. Поэтому помимо чистки устаревших id наборы, которых не
  // было в прошлый раз (т.е. появившиеся в каталоге впервые), добавляются
  // в выбор автоматически — как будто пользователь и так выбирал "всё".
  useEffect(() => {
    if (selectedIds === null) return
    const currentIds = allSets.map((s) => s.id)
    const currentIdSet = new Set(currentIds)
    const knownIds = new Set(readJson<string[]>(STORAGE_KEYS.knownWordSetIds, selectedIds))
    const newlyAppeared = currentIds.filter((id) => !knownIds.has(id))
    const stillValid = selectedIds.filter((id) => currentIdSet.has(id))
    const next = Array.from(new Set([...stillValid, ...newlyAppeared]))
    const changed = next.length !== selectedIds.length || next.some((id) => !selectedIds.includes(id))
    if (changed) {
      setSelectedIds(next)
      writeJson(STORAGE_KEYS.selectedWordSetIds, next)
    }
    writeJson(STORAGE_KEYS.knownWordSetIds, currentIds)
  }, [allSets, selectedIds])

  const toggle = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const base = prev ?? allSets.map((s) => s.id)
      const next = base.includes(id) ? base.filter((x) => x !== id) : [...base, id]
      writeJson(STORAGE_KEYS.selectedWordSetIds, next)
      return next
    })
  }, [allSets])

  /** Массово добавить/убрать сразу несколько наборов (например, всю категорию) одним изменением. */
  const toggleMany = useCallback((ids: string[], select: boolean) => {
    setSelectedIds((prev) => {
      const base = prev ?? allSets.map((s) => s.id)
      const idSet = new Set(ids)
      const next = select ? [...base, ...ids.filter((id) => !base.includes(id))] : base.filter((id) => !idSet.has(id))
      writeJson(STORAGE_KEYS.selectedWordSetIds, next)
      return next
    })
  }, [allSets])

  const selectAll = useCallback(() => {
    const all = allSets.map((s) => s.id)
    writeJson(STORAGE_KEYS.selectedWordSetIds, all)
    setSelectedIds(all)
  }, [allSets])

  const selectNone = useCallback(() => {
    writeJson(STORAGE_KEYS.selectedWordSetIds, [])
    setSelectedIds([])
  }, [])

  return { selectedIds: effectiveIds, toggle, toggleMany, selectAll, selectNone }
}
