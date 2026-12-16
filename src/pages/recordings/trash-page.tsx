import { RiDeleteBinLine, RiFileMusicLine } from "@remixicon/react"
import { useEffect, useState } from "react"
import { Link } from "react-router"

import { PageHeading } from "@/components/page-heading"
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
    clearAudioTrash,
    getAudioDisplayName,
    getTrashedAudioFiles,
    restoreAudioFile,
    type TrashedAudioFile,
} from "@/lib/audio-files"
import { formatFileSize } from "@/lib/format-file-size"

function formatDate(value: string) {
    const date = new Date(value)
    return Number.isNaN(date.getTime())
        ? value
        : new Intl.DateTimeFormat("ru-RU", {
              dateStyle: "medium",
              timeStyle: "short",
          }).format(date)
}

export function TrashPage() {
    const [entries, setEntries] = useState<TrashedAudioFile[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [restoreErrors, setRestoreErrors] = useState<Record<string, string>>(
        {}
    )
    const [restoringId, setRestoringId] = useState<string | null>(null)
    const [clearOpen, setClearOpen] = useState(false)
    const [clearing, setClearing] = useState(false)
    const [clearError, setClearError] = useState<string | null>(null)
    const [version, setVersion] = useState(0)

    useEffect(() => {
        const controller = new AbortController()
        void getTrashedAudioFiles(controller.signal)
            .then((result) => {
                if (controller.signal.aborted) return
                setEntries(result)
                setError(null)
                setLoading(false)
            })
            .catch((cause: unknown) => {
                if (controller.signal.aborted) return
                setError(
                    cause instanceof Error
                        ? cause.message
                        : "Не удалось загрузить корзину"
                )
                setLoading(false)
            })
        return () => controller.abort()
    }, [version])

    function retry() {
        setLoading(true)
        setError(null)
        setVersion((current) => current + 1)
    }

    async function handleRestore(id: string) {
        if (restoringId || clearing) return
        setRestoringId(id)
        setRestoreErrors((current) => {
            const next = { ...current }
            delete next[id]
            return next
        })
        try {
            await restoreAudioFile(id)
            setEntries((current) =>
                current.filter((entry) => entry.audio.id !== id)
            )
        } catch (cause) {
            setRestoreErrors((current) => ({
                ...current,
                [id]:
                    cause instanceof Error
                        ? cause.message
                        : "Не удалось восстановить файл",
            }))
        } finally {
            setRestoringId(null)
        }
    }

    async function handleClear() {
        if (clearing || restoringId || entries.length === 0) return
        setClearing(true)
        setClearError(null)
        try {
            await clearAudioTrash()
            setEntries([])
            setRestoreErrors({})
            setClearOpen(false)
        } catch (cause) {
            setClearError(
                cause instanceof Error
                    ? cause.message
                    : "Не удалось очистить корзину"
            )
        } finally {
            setClearing(false)
        }
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <PageHeading
                title="Корзина"
                action={
                    <div className="flex flex-wrap items-center gap-2">
                        {!loading && !error && entries.length > 0 && (
                            <Button
                                type="button"
                                variant="destructive"
                                size="xs"
                                disabled={restoringId !== null || clearing}
                                onClick={() => setClearOpen(true)}
                                className="tracking-normal normal-case"
                            >
                                Очистить корзину
                            </Button>
                        )}
                        <Link
                            to="/recordings"
                            className={buttonVariants({
                                variant: "secondary",
                                size: "xs",
                                className: "tracking-normal normal-case",
                            })}
                        >
                            К записям
                        </Link>
                    </div>
                }
            />
            <p className="mb-5 font-mono text-xs text-muted-foreground">
                Файлы хранятся в корзине 30 дней. Папки удаляются сразу.
            </p>
            {loading ? (
                <div
                    className="w-full space-y-1.5"
                    role="status"
                    aria-label="Загружаем корзину"
                >
                    {[0, 1, 2].map((index) => (
                        <div
                            key={index}
                            className="flex items-center gap-3 border border-border/60 bg-card p-3"
                            aria-hidden="true"
                        >
                            <Skeleton className="size-5 shrink-0" />
                            <div className="flex-1 space-y-2">
                                <Skeleton className="h-4 w-2/3" />
                                <Skeleton className="h-3 w-1/2" />
                            </div>
                            <Skeleton className="h-7 w-24" />
                        </div>
                    ))}
                </div>
            ) : error ? (
                <div className="w-full space-y-3 border border-border/60 bg-card p-5">
                    <p
                        role="alert"
                        className="font-mono text-sm text-destructive"
                    >
                        {error}
                    </p>
                    <Button
                        type="button"
                        size="xs"
                        onClick={retry}
                    >
                        Повторить
                    </Button>
                </div>
            ) : entries.length === 0 ? (
                <div className="flex w-full items-center gap-2 border border-border/60 bg-card p-5 font-mono text-sm text-muted-foreground">
                    <RiDeleteBinLine
                        className="size-5 shrink-0"
                        aria-hidden="true"
                    />
                    Корзина пуста.
                </div>
            ) : (
                <ul className="app-scrollbar min-h-0 w-full flex-1 space-y-1.5 overflow-y-auto overscroll-contain">
                    {entries.map(({ audio, deletedAt, expiresAt }) => (
                        <li
                            key={audio.id}
                            className="flex flex-wrap items-center gap-3 border border-border/60 bg-card p-3"
                        >
                            <RiFileMusicLine
                                className="size-5 shrink-0 text-muted-foreground"
                                aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm">
                                    {getAudioDisplayName(audio)}
                                </p>
                                <p className="font-mono text-xs text-muted-foreground">
                                    {formatFileSize(audio.sizeBytes)} · Удалён{" "}
                                    {formatDate(deletedAt)}
                                </p>
                                <p className="font-mono text-xs text-muted-foreground">
                                    Будет удалён {formatDate(expiresAt)}
                                </p>
                                {restoreErrors[audio.id] && (
                                    <p
                                        role="alert"
                                        className="mt-1 font-mono text-xs text-destructive"
                                    >
                                        {restoreErrors[audio.id]}
                                    </p>
                                )}
                            </div>
                            <Button
                                type="button"
                                size="xs"
                                variant="secondary"
                                disabled={restoringId !== null || clearing}
                                onClick={() => void handleRestore(audio.id)}
                                className="tracking-normal normal-case"
                            >
                                {restoringId === audio.id
                                    ? "Восстанавливаем..."
                                    : "Восстановить"}
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
            <AlertDialog
                open={clearOpen}
                onOpenChange={(open) => {
                    if (clearing) return
                    setClearOpen(open)
                    if (!open) setClearError(null)
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Очистить корзину?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Все файлы в корзине будут удалены без возможности
                            восстановления.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    {clearError && (
                        <p
                            role="alert"
                            className="font-mono text-xs text-destructive"
                        >
                            {clearError}
                        </p>
                    )}
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={clearing}>
                            Отмена
                        </AlertDialogCancel>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={clearing}
                            onClick={() => void handleClear()}
                        >
                            {clearing ? "Очищаем..." : "Очистить"}
                        </Button>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    )
}
