import { useEffect, useState } from "react"
import { useLocation, useParams } from "react-router"

import { Breadcrumbs } from "@/components/breadcrumbs"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
    getAudioDisplayName,
    getAudioFiles,
    getAudioTranscript,
    type AudioTranscript,
} from "@/lib/audio-files"

function formatTime(seconds: number) {
    if (!Number.isFinite(seconds) || seconds < 0) return "00:00"
    const whole = Math.floor(seconds)
    const hours = Math.floor(whole / 3600)
    const minutes = Math.floor((whole % 3600) / 60)
    const rest = whole % 60
    return hours > 0
        ? `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`
        : `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`
}

export function RecordingPage() {
    const { recordingId } = useParams()
    const location = useLocation()
    const nameFromLink = (location.state as { fileName?: string } | null)
        ?.fileName
    const [fileInfo, setFileInfo] = useState<{
        id: string
        name: string
    } | null>(null)
    const [response, setResponse] = useState<{
        id: string
        transcript: AudioTranscript | null
        error: string | null
    } | null>(null)
    const [version, setVersion] = useState(0)

    useEffect(() => {
        if (!recordingId || nameFromLink) return
        const controller = new AbortController()
        void getAudioFiles(controller.signal)
            .then((files) => {
                if (!controller.signal.aborted) {
                    const file = files.find((item) => item.id === recordingId)
                    if (file)
                        setFileInfo({
                            id: recordingId,
                            name: getAudioDisplayName(file),
                        })
                }
            })
            .catch(() => undefined)
        return () => controller.abort()
    }, [recordingId, nameFromLink])

    useEffect(() => {
        if (!recordingId) return
        const controller = new AbortController()
        void getAudioTranscript(recordingId, controller.signal)
            .then((result) => {
                if (controller.signal.aborted) return
                setResponse({
                    id: recordingId,
                    transcript: result,
                    error: null,
                })
            })
            .catch((cause: unknown) => {
                if (controller.signal.aborted) return
                setResponse({
                    id: recordingId,
                    transcript: null,
                    error:
                        cause instanceof Error
                            ? cause.message
                            : "Не удалось загрузить транскрипт",
                })
            })
        return () => controller.abort()
    }, [recordingId, version])

    const title =
        nameFromLink ??
        (fileInfo?.id === recordingId ? fileInfo?.name : null) ??
        "Результат записи"
    const loading = response?.id !== recordingId
    const error = loading ? null : response?.error
    const transcript = loading ? null : response?.transcript

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="mb-4">
                <Breadcrumbs
                    items={[
                        { label: "Записи", to: "/recordings" },
                        { label: title },
                    ]}
                />
            </div>
            <PageHeading title={title} />
            <Card className="min-h-40 flex-1 gap-3 border border-border/60 bg-card p-4 shadow-none ring-0">
                <h2 className="shrink-0 font-serif text-base">
                    Расшифровка и результаты ИИ
                </h2>
                <div className="app-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    {loading ? (
                        <div
                            className="space-y-4"
                            role="status"
                            aria-label="Загружаем транскрипт"
                        >
                            {[0, 1, 2].map((index) => (
                                <div
                                    key={index}
                                    className="space-y-2"
                                    aria-hidden="true"
                                >
                                    <Skeleton className="h-4 w-32" />
                                    <Skeleton className="h-4 w-3/4" />
                                </div>
                            ))}
                        </div>
                    ) : error ? (
                        <div className="space-y-3">
                            <p
                                role="alert"
                                className="font-mono text-sm text-destructive"
                            >
                                {error}
                            </p>
                            <Button
                                type="button"
                                size="xs"
                                onClick={() => {
                                    setResponse(null)
                                    setVersion((current) => current + 1)
                                }}
                            >
                                Повторить
                            </Button>
                        </div>
                    ) : transcript?.segments.length === 0 ? (
                        <p className="font-mono text-sm text-muted-foreground">
                            В транскрипте пока нет реплик.
                        </p>
                    ) : (
                        <div className="space-y-3">
                            {transcript?.segments.map((segment) => (
                                <div
                                    key={`${segment.index}-${segment.id}`}
                                    className="font-mono text-sm leading-relaxed"
                                >
                                    <p className="text-primary">
                                        {formatTime(segment.start)} /{" "}
                                        {segment.speaker || "Спикер"}
                                    </p>
                                    <p className="mt-0.5 whitespace-pre-wrap">
                                        {segment.text}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </Card>
            {!loading && !error && (
                <div className="mt-3 grid shrink-0 gap-2 sm:grid-cols-3">
                    {["Кратко", "Решения", "Задачи"].map((title) => (
                        <Card
                            key={title}
                            className="min-h-28 gap-1 border border-border/60 bg-card p-3 shadow-none ring-0"
                        >
                            <h2 className="text-base">{title}</h2>
                            <p className="font-mono text-xs text-muted-foreground">
                                Пока нет данных.
                            </p>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    )
}
