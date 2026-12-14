import { useEffect, useState } from "react"
import { useLocation, useParams } from "react-router"

import { Breadcrumbs } from "@/components/breadcrumbs"
import { PageHeading } from "@/components/page-heading"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { RecordingAnalysis } from "@/pages/recordings/recording-analysis"
import {
    downloadAudioResult,
    downloadAudioTranscript,
    getAudioAnalysis,
    getAudioDisplayName,
    getAudioFile,
    getAudioTranscript,
    type AudioAnalysis,
    type AudioTranscript,
    type TranscriptExportFormat,
} from "@/lib/audio-files"
import type { AudioStatus } from "@/lib/upload-audio"

const processingMessages: Partial<Record<AudioStatus, string>> = {
    RECEIVED: "Файл сохранён. Ожидаем начала обработки.",
    FORWARDED: "Задание принято. Обработка в процессе.",
    PROCESSING: "Идёт расшифровка и анализ записи.",
}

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
        status: AudioStatus
        resultAvailable: boolean
        resultFilename: string | null
        originalFilename: string
    } | null>(null)
    const [downloading, setDownloading] = useState(false)
    const [downloadError, setDownloadError] = useState<string | null>(null)
    const [response, setResponse] = useState<{
        id: string
        phase: "processing" | "ready" | "error"
        status?: AudioStatus
        transcript: AudioTranscript | null
        error: string | null
    } | null>(null)
    const [version, setVersion] = useState(0)
    const [analysisResponse, setAnalysisResponse] = useState<{
        id: string
        analysis: AudioAnalysis | null
        error: string | null
    } | null>(null)

    useEffect(() => {
        if (!recordingId) return
        const id: string = recordingId
        const controller = new AbortController()
        let timeoutId: number | undefined

        async function checkStatus() {
            try {
                const file = await getAudioFile(id, controller.signal)
                if (controller.signal.aborted) return
                setFileInfo({
                    id,
                    name: getAudioDisplayName(file),
                    status: file.status,
                    resultAvailable: file.resultAvailable,
                    resultFilename: file.resultFilename,
                    originalFilename: file.originalFilename,
                })

                if (file.status === "FAILED") {
                    setResponse({
                        id,
                        phase: "error",
                        transcript: null,
                        error:
                            file.errorMessage ||
                            "Обработка записи завершилась ошибкой",
                    })
                    return
                }

                if (file.status === "COMPLETED") {
                    void getAudioAnalysis(id, controller.signal)
                        .then((analysis) => {
                            if (!controller.signal.aborted)
                                setAnalysisResponse({
                                    id,
                                    analysis,
                                    error: null,
                                })
                        })
                        .catch((cause: unknown) => {
                            if (!controller.signal.aborted)
                                setAnalysisResponse({
                                    id,
                                    analysis: null,
                                    error:
                                        cause instanceof Error
                                            ? cause.message
                                            : "Не удалось загрузить анализ",
                                })
                        })
                    const transcript = await getAudioTranscript(
                        id,
                        controller.signal
                    )
                    if (controller.signal.aborted) return
                    setResponse({
                        id,
                        phase: "ready",
                        transcript,
                        error: null,
                    })
                    return
                }

                setResponse({
                    id,
                    phase: "processing",
                    status: file.status,
                    transcript: null,
                    error: null,
                })
                timeoutId = window.setTimeout(() => void checkStatus(), 5_000)
            } catch (cause) {
                if (controller.signal.aborted) return
                setResponse({
                    id,
                    phase: "error",
                    transcript: null,
                    error:
                        cause instanceof Error
                            ? cause.message
                            : "Не удалось загрузить запись",
                })
            }
        }

        void checkStatus()
        return () => {
            controller.abort()
            window.clearTimeout(timeoutId)
        }
    }, [recordingId, version])

    const title =
        (fileInfo?.id === recordingId ? fileInfo?.name : null) ??
        nameFromLink ??
        "Результат записи"
    const loading = response?.id !== recordingId
    const processing = !loading && response?.phase === "processing"
    const error = loading ? null : response?.error
    const transcript = response?.phase === "ready" ? response.transcript : null
    const canDownload =
        fileInfo?.id === recordingId && fileInfo?.resultAvailable
    const showAnalysis =
        fileInfo?.id === recordingId && fileInfo?.status === "COMPLETED"
    const analysis =
        analysisResponse?.id === recordingId
            ? analysisResponse?.analysis
            : undefined
    const analysisError =
        analysisResponse?.id === recordingId
            ? (analysisResponse?.error ?? null)
            : null

    function retry() {
        setResponse(null)
        setAnalysisResponse(null)
        setVersion((current) => current + 1)
    }

    async function handleDownload(format: "json" | TranscriptExportFormat) {
        if (!recordingId || downloading) return
        setDownloading(true)
        setDownloadError(null)
        try {
            if (format === "json") {
                await downloadAudioResult(recordingId, fileInfo?.resultFilename)
            } else {
                await downloadAudioTranscript(
                    recordingId,
                    format,
                    fileInfo?.originalFilename
                )
            }
        } catch (cause) {
            setDownloadError(
                cause instanceof Error
                    ? cause.message
                    : "Не удалось скачать результат"
            )
        } finally {
            setDownloading(false)
        }
    }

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
            <PageHeading
                title={title}
                action={
                    canDownload && (
                        <Select
                            value={null}
                            onValueChange={(format) => {
                                if (
                                    format === "json" ||
                                    format === "txt" ||
                                    format === "srt" ||
                                    format === "vtt"
                                ) {
                                    void handleDownload(format)
                                }
                            }}
                        >
                            <SelectTrigger
                                size="sm"
                                disabled={downloading}
                                aria-label="Выбрать формат скачивания результата"
                                className="border border-primary bg-primary px-4 text-xs font-semibold tracking-normal text-white data-placeholder:text-white hover:bg-primary/80 [&_svg]:text-white"
                            >
                                <SelectValue
                                    className="text-white"
                                    placeholder={
                                        downloading
                                            ? "Скачиваем..."
                                            : "Скачать результат"
                                    }
                                />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                {(["json", "txt", "srt", "vtt"] as const).map(
                                    (format) => (
                                        <SelectItem
                                            key={format}
                                            value={format}
                                        >
                                            {format.toUpperCase()}
                                        </SelectItem>
                                    )
                                )}
                            </SelectContent>
                        </Select>
                    )
                }
            />
            {downloadError && (
                <p
                    role="alert"
                    className="mb-3 font-mono text-sm text-destructive"
                >
                    {downloadError}
                </p>
            )}
            <div
                className={`min-h-0 flex-1 gap-3 ${showAnalysis ? "grid lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)]" : "flex"}`}
            >
                <Card
                    className={`gap-3 border border-border/60 bg-card p-4 shadow-none ring-0 ${showAnalysis ? "h-[50vh] min-h-40 lg:h-full lg:min-h-0" : "min-h-40 flex-1"}`}
                >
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
                        ) : processing ? (
                            <div
                                className="flex min-h-32 flex-col items-center justify-center gap-3 text-center"
                                role="status"
                            >
                                <span
                                    className="size-7 animate-spin rounded-full border-2 border-muted border-t-primary"
                                    aria-hidden="true"
                                />
                                <p className="font-mono text-sm">
                                    {processingMessages[
                                        response?.status ?? "PROCESSING"
                                    ] ?? "Идёт обработка записи."}
                                </p>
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
                                    onClick={retry}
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
                {showAnalysis && (
                    <RecordingAnalysis
                        analysis={analysis}
                        error={analysisError}
                        onRetry={retry}
                    />
                )}
            </div>
        </div>
    )
}
