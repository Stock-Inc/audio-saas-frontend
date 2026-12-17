import { useEffect, useState } from "react"
import { Link } from "react-router"

import { PageHeading } from "@/components/page-heading"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import {
    getAudioDisplayName,
    getAudioFiles,
    type AudioFile,
} from "@/lib/audio-files"
import { formatFileSize } from "@/lib/format-file-size"

const statusLabels: Record<AudioFile["status"], string> = {
    RECEIVED: "Файл сохранён",
    FORWARDED: "Задание принято",
    PROCESSING: "Идёт обработка",
    COMPLETED: "Готово",
    FAILED: "Ошибка",
}

function formatDate(value: string) {
    const date = new Date(value)
    return Number.isNaN(date.getTime())
        ? value
        : new Intl.DateTimeFormat("ru-RU", {
              dateStyle: "medium",
              timeStyle: "short",
          }).format(date)
}

function Statistics({
    files,
    loading,
}: {
    files: AudioFile[]
    loading: boolean
}) {
    const statistics = [
        { label: "Всего записей", value: files.length },
        {
            label: "Готово",
            value: files.filter((file) => file.status === "COMPLETED").length,
        },
        {
            label: "В обработке",
            value: files.filter((file) =>
                ["RECEIVED", "FORWARDED", "PROCESSING"].includes(file.status)
            ).length,
        },
    ]

    return (
        <div className="grid gap-3 sm:grid-cols-3">
            {statistics.map((item) => (
                <Card
                    key={item.label}
                    className="gap-0 border border-border/60 bg-card p-4 shadow-none ring-0 sm:min-h-24"
                >
                    <p className="font-mono text-xs text-muted-foreground">
                        {item.label}
                    </p>
                    {loading ? (
                        <Skeleton className="mt-2 h-8 w-16" />
                    ) : (
                        <p className="mt-1 font-serif text-3xl leading-none">
                            {item.value}
                        </p>
                    )}
                </Card>
            ))}
        </div>
    )
}

export function OverviewPage() {
    const [files, setFiles] = useState<AudioFile[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [version, setVersion] = useState(0)

    useEffect(() => {
        const controller = new AbortController()
        void getAudioFiles(controller.signal)
            .then((result) => {
                if (controller.signal.aborted) return
                setFiles(
                    [...result].sort(
                        (a, b) =>
                            new Date(b.createdAt).getTime() -
                            new Date(a.createdAt).getTime()
                    )
                )
                setError(null)
                setLoading(false)
            })
            .catch((cause: unknown) => {
                if (controller.signal.aborted) return
                setError(
                    cause instanceof Error
                        ? cause.message
                        : "Не удалось загрузить записи"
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

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <PageHeading
                title="Все записи"
                action={
                    <Link
                        to="/upload"
                        className={buttonVariants({
                            size: "xs",
                            className: "tracking-normal normal-case",
                        })}
                    >
                        Новая запись
                    </Link>
                }
            />
            {!error && (
                <Statistics
                    files={files}
                    loading={loading}
                />
            )}
            <section className="mt-4 flex min-h-0 flex-1 flex-col">
                <h2 className="mb-3 text-base">Недавние записи</h2>
                {error ? (
                    <Card className="gap-3 border border-border/60 bg-card p-5 shadow-none ring-0">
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
                    </Card>
                ) : (
                    <Card className="min-h-0 flex-1 gap-0 border border-border/60 bg-card p-2.5 shadow-none ring-0">
                        <div className="app-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
                            {loading ? (
                                <p
                                    role="status"
                                    className="p-2 font-mono text-xs text-muted-foreground"
                                >
                                    Загружаем записи...
                                </p>
                            ) : files.length === 0 ? (
                                <p className="p-2 font-mono text-xs text-muted-foreground">
                                    Записей пока нет.
                                </p>
                            ) : (
                                <Table className="font-mono text-xs">
                                    <TableHeader className="bg-muted/60 [&_tr]:border-0">
                                        <TableRow className="border-0 text-sm hover:bg-transparent">
                                            <TableHead className="h-7 px-2 font-normal normal-case">
                                                Запись
                                            </TableHead>
                                            <TableHead className="h-7 px-2 font-normal normal-case">
                                                Загружена
                                            </TableHead>
                                            <TableHead className="h-7 px-2 font-normal normal-case">
                                                Статус
                                            </TableHead>
                                            <TableHead className="h-7 px-2 font-normal normal-case">
                                                Размер
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {files.slice(0, 8).map((file) => {
                                            const name =
                                                getAudioDisplayName(file)
                                            return (
                                                <TableRow
                                                    key={file.id}
                                                    className="border-0 hover:bg-muted/30"
                                                >
                                                    <TableCell className="px-2 py-2">
                                                        <Link
                                                            to={`/recordings/${file.id}`}
                                                            state={{
                                                                fileName: name,
                                                            }}
                                                            className="hover:text-primary"
                                                        >
                                                            {name}
                                                        </Link>
                                                    </TableCell>
                                                    <TableCell className="px-2 py-2">
                                                        {formatDate(
                                                            file.createdAt
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="px-2 py-2">
                                                        <Badge
                                                            variant={
                                                                file.status ===
                                                                "FAILED"
                                                                    ? "destructive"
                                                                    : "secondary"
                                                            }
                                                            className="font-normal tracking-normal normal-case"
                                                        >
                                                            {statusLabels[
                                                                file.status
                                                            ] ?? file.status}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="px-2 py-2">
                                                        {formatFileSize(
                                                            file.sizeBytes
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            )
                                        })}
                                    </TableBody>
                                </Table>
                            )}
                        </div>
                    </Card>
                )}
            </section>
        </div>
    )
}
