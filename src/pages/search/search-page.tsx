import { RiSearchLine } from "@remixicon/react"
import { useEffect, useState } from "react"
import { useSearchParams } from "react-router"

import { Breadcrumbs } from "@/components/breadcrumbs"
import { AudioRow } from "@/components/file-browser/file-browser-list"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { searchAudioFiles, type AudioFile } from "@/lib/audio-files"

const batchSize = 50
const pageSize = 10
const pagesPerBatch = batchSize / pageSize

type SearchResult = {
    query: string
    offset: number
    files: AudioFile[]
    error: string | null
}

export function SearchPage() {
    const [searchParams, setSearchParams] = useSearchParams()
    const query = searchParams.get("q")?.trim() ?? ""
    const pageValue = Number(searchParams.get("page"))
    const page =
        Number.isSafeInteger(pageValue) && pageValue > 0 ? pageValue : 1
    const offset = Math.floor((page - 1) / pagesPerBatch) * batchSize
    const start = ((page - 1) % pagesPerBatch) * pageSize
    const [result, setResult] = useState<SearchResult | null>(null)
    const [emptyBatch, setEmptyBatch] = useState<{
        query: string
        offset: number
    } | null>(null)
    const [version, setVersion] = useState(0)

    useEffect(() => {
        if (!query) return
        const controller = new AbortController()
        void searchAudioFiles(query, offset, controller.signal)
            .then((files) => {
                if (!controller.signal.aborted) {
                    if (offset > 0 && files.length === 0) {
                        setEmptyBatch({ query, offset })
                        setSearchParams(
                            { q: query, page: String(offset / pageSize) },
                            { replace: true }
                        )
                        return
                    }
                    setResult({ query, offset, files, error: null })
                }
            })
            .catch((cause: unknown) => {
                if (!controller.signal.aborted) {
                    setResult({
                        query,
                        offset,
                        files: [],
                        error:
                            cause instanceof Error
                                ? cause.message
                                : "Не удалось выполнить поиск",
                    })
                }
            })
        return () => controller.abort()
    }, [query, offset, version, setSearchParams])

    const current =
        result?.query === query && result.offset === offset ? result : null
    const loading = Boolean(query) && current === null
    const files = current?.files ?? []
    const visibleFiles = files.slice(start, start + pageSize)
    const hasNext =
        files.length > start + pageSize ||
        (files.length === batchSize &&
            start === batchSize - pageSize &&
            !(
                emptyBatch?.query === query &&
                emptyBatch.offset === offset + batchSize
            ))

    function goToPage(nextPage: number) {
        setSearchParams({ q: query, page: String(nextPage) })
    }

    function refresh() {
        setResult(null)
        setVersion((value) => value + 1)
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="mb-4">
                <Breadcrumbs
                    items={[
                        { label: "Записи", to: "/recordings" },
                        { label: "Поиск" },
                    ]}
                />
            </div>
            <PageHeading title="Результаты поиска" />
            {query && (
                <p className="mb-4 truncate font-mono text-sm text-muted-foreground">
                    Запрос: "{query}"
                </p>
            )}
            <section
                aria-labelledby="search-results-title"
                className="flex min-h-0 flex-1 flex-col"
            >
                <h2
                    id="search-results-title"
                    className="mb-2 font-mono text-xs tracking-wide text-muted-foreground uppercase"
                >
                    Записи{query && ` · страница ${page}`}
                </h2>
                {!query ? (
                    <div className="flex min-h-32 items-center gap-2 border border-border/60 bg-card p-5 font-mono text-sm text-muted-foreground">
                        <RiSearchLine
                            className="size-5 shrink-0"
                            aria-hidden="true"
                        />
                        Введите запрос в строке поиска наверху.
                    </div>
                ) : loading ? (
                    <div
                        className="space-y-1.5"
                        role="status"
                        aria-label="Ищем записи"
                    >
                        {[0, 1, 2, 3].map((index) => (
                            <div
                                key={index}
                                className="flex items-center gap-3 border border-border/60 bg-card p-3"
                                aria-hidden="true"
                            >
                                <Skeleton className="size-5 shrink-0" />
                                <div className="flex-1 space-y-2">
                                    <Skeleton className="h-4 w-2/3" />
                                    <Skeleton className="h-3 w-16" />
                                </div>
                                <Skeleton className="h-5 w-20" />
                            </div>
                        ))}
                    </div>
                ) : current?.error ? (
                    <div className="space-y-3 border border-border/60 bg-card p-5">
                        <p
                            role="alert"
                            className="font-mono text-sm text-destructive"
                        >
                            {current.error}
                        </p>
                        <Button
                            type="button"
                            size="xs"
                            onClick={refresh}
                        >
                            Повторить
                        </Button>
                    </div>
                ) : visibleFiles.length === 0 ? (
                    <div className="border border-border/60 bg-card p-5 font-mono text-sm text-muted-foreground">
                        {page === 1
                            ? "Ничего не найдено."
                            : "На этой странице больше нет записей."}
                    </div>
                ) : (
                    <ul className="app-scrollbar min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain">
                        {visibleFiles.map((file) => (
                            <li key={file.id}>
                                <AudioRow
                                    file={file}
                                    currentFolderId={file.folder?.id ?? null}
                                    showDragHandle={false}
                                    onRenamed={refresh}
                                    onDeleted={refresh}
                                />
                            </li>
                        ))}
                    </ul>
                )}
                {query &&
                    !loading &&
                    !current?.error &&
                    (page > 1 || hasNext) && (
                        <nav
                            aria-label="Страницы результатов"
                            className="mt-4 flex items-center justify-center gap-3"
                        >
                            <Button
                                type="button"
                                variant="secondary"
                                size="xs"
                                disabled={page === 1}
                                onClick={() => goToPage(page - 1)}
                            >
                                Назад
                            </Button>
                            <span
                                className="font-mono text-sm"
                                aria-current="page"
                            >
                                {page}
                            </span>
                            <Button
                                type="button"
                                variant="secondary"
                                size="xs"
                                disabled={!hasNext}
                                onClick={() => goToPage(page + 1)}
                            >
                                Вперёд
                            </Button>
                        </nav>
                    )}
            </section>
        </div>
    )
}
