import { RiCloseLine, RiLoader4Line, RiRestartLine } from "@remixicon/react"
import { useEffect } from "react"
import { Link } from "react-router"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { getAudioStatus } from "@/lib/upload-audio"
import { processUploadItem } from "@/lib/process-upload-item"
import { useUploadStore, type QueuedAudioFile } from "@/lib/stores/upload-store"
import { formatFileSize } from "@/lib/format-file-size"

export function UploadQueueItem({ item }: { item: QueuedAudioFile }) {
    const {
        id,
        file,
        wavFile,
        status,
        error,
        serverId,
        serverStatus,
        pollError,
    } = item
    const removeFile = useUploadStore((state) => state.removeFile)
    const isProcessing = useUploadStore((state) =>
        state.files.some(
            (file) =>
                file.status === "converting" || file.status === "uploading"
        )
    )
    const canRetry = status === "error" || serverStatus === "FAILED"
    const active = status === "converting" || status === "uploading"
    const serverActive =
        status === "uploaded" &&
        serverStatus !== "COMPLETED" &&
        serverStatus !== "FAILED"

    useEffect(() => {
        if (
            !serverId ||
            serverStatus === "COMPLETED" ||
            serverStatus === "FAILED"
        ) {
            return
        }

        let inFlight = false
        let controller: AbortController | null = null
        const interval = window.setInterval(async () => {
            if (inFlight) return
            inFlight = true
            controller = new AbortController()
            try {
                const job = await getAudioStatus(serverId, controller.signal)
                const current = useUploadStore
                    .getState()
                    .files.find((file) => file.id === id)
                if (
                    !controller.signal.aborted &&
                    current?.serverId === serverId
                ) {
                    useUploadStore.getState().setServerStatus(id, job)
                }
            } catch (error) {
                const current = useUploadStore
                    .getState()
                    .files.find((file) => file.id === id)
                if (
                    !controller.signal.aborted &&
                    current?.serverId === serverId
                ) {
                    useUploadStore
                        .getState()
                        .setPollError(
                            id,
                            error instanceof Error
                                ? error.message
                                : "Не удалось проверить статус"
                        )
                }
            } finally {
                inFlight = false
            }
        }, 5_000)

        return () => {
            window.clearInterval(interval)
            controller?.abort()
        }
    }, [id, serverId, serverStatus])

    const statusMessage = {
        RECEIVED: "Файл сохранён на сервере",
        FORWARDED: "ML-сервис принял задание",
        PROCESSING: "Транскрипция и анализ выполняются",
        COMPLETED: "Результат готов к скачиванию",
        FAILED: "Обработка завершилась ошибкой",
    }[serverStatus ?? "RECEIVED"]

    return (
        <div
            aria-busy={active || serverActive}
            className="flex items-center justify-between gap-4 px-1 py-2"
        >
            <div className="min-w-0 font-mono text-xs">
                {serverId ? (
                    <Link
                        to={`/recordings/${serverId}`}
                        state={{ fileName: file.name }}
                        className={`block truncate text-sm hover:text-primary hover:underline ${active ? "text-primary motion-safe:animate-pulse" : ""}`}
                    >
                        {file.name}
                    </Link>
                ) : (
                    <p
                        className={`truncate text-sm ${active ? "text-primary motion-safe:animate-pulse" : ""}`}
                    >
                        {file.name}
                    </p>
                )}
                <p className="mt-0.5 text-muted-foreground">
                    {formatFileSize(file.size)}
                    {wavFile &&
                        ` → ${wavFile.name} · ${formatFileSize(wavFile.size)}`}
                </p>
                {serverStatus && (
                    <p
                        className={`${serverActive && "animate-pulse"} mt-1 text-muted-foreground`}
                        role="status"
                    >
                        {statusMessage}
                    </p>
                )}
                {error && (
                    <p
                        className="mt-1 text-destructive"
                        role="alert"
                    >
                        {error}
                    </p>
                )}
                {pollError && (
                    <p
                        className="mt-1 text-destructive"
                        role="alert"
                    >
                        {pollError}. Повторяем запрос статуса.
                    </p>
                )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
                {active && (
                    <RiLoader4Line
                        className="size-4 text-primary motion-safe:animate-spin"
                        aria-hidden="true"
                    />
                )}
                <Badge
                    variant={
                        status === "error" || serverStatus === "FAILED"
                            ? "destructive"
                            : "secondary"
                    }
                    className="px-2 py-1 font-normal tracking-normal"
                >
                    {status === "queued" && "В очереди"}
                    {status === "converting" && "Конвертация"}
                    {status === "ready" && "Готов к отправке"}
                    {status === "uploading" && "Отправка"}
                    {status === "uploaded" &&
                        (serverStatus === "COMPLETED"
                            ? "Готово"
                            : serverStatus === "FAILED"
                              ? "Ошибка"
                              : serverStatus === "PROCESSING"
                                ? "Обработка"
                                : "Ожидает обработки")}
                    {status === "error" && "Ошибка"}
                </Badge>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Повторить отправку и обработку ${file.name}`}
                    title="Повторить отправку и обработку"
                    disabled={!canRetry || isProcessing}
                    onClick={() => void processUploadItem(id)}
                >
                    <RiRestartLine className="size-4" />
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Убрать ${file.name} из очереди`}
                    disabled={status === "converting" || status === "uploading"}
                    onClick={() => removeFile(id)}
                >
                    <RiCloseLine className="size-4" />
                </Button>
            </div>
        </div>
    )
}
