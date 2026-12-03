import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { processUploadItem } from "@/lib/process-upload-item"
import { useUploadStore } from "@/lib/stores/upload-store"
import type { AudioOptions } from "@/lib/upload-audio"

export function ProcessingSettings() {
    const [options, setOptions] = useState<AudioOptions>({
        diarization: true,
        summary: true,
        tasks: true,
    })
    const files = useUploadStore((state) => state.files)
    const isConverting = files.some((item) => item.status === "converting")
    const isUploading = files.some((item) => item.status === "uploading")
    const isProcessing = isConverting || isUploading
    const hasPendingFiles = files.some(
        (item) =>
            item.status === "queued" ||
            item.status === "ready" ||
            item.status === "error"
    )

    async function handleUpload() {
        const store = useUploadStore.getState()
        if (
            store.files.some(
                (item) =>
                    item.status === "converting" || item.status === "uploading"
            )
        )
            return

        const pendingIds = store.files
            .filter(
                (item) =>
                    item.status === "queued" ||
                    item.status === "ready" ||
                    item.status === "error"
            )
            .map((item) => item.id)

        for (const id of pendingIds) await processUploadItem(id, options)
    }

    function setOption(name: keyof AudioOptions, checked: boolean) {
        setOptions((current) => ({ ...current, [name]: checked }))
    }

    return (
        <Card className="gap-0 border border-border/60 bg-card p-4 shadow-none ring-0 sm:p-5">
            <div className="grid gap-5 md:grid-cols-2 md:gap-6">
                <div className="border-b border-border/60 pb-5 md:border-r md:border-b-0 md:pr-6 md:pb-0">
                    <h2 className="text-base">Как проходит обработка</h2>
                    <p className="mt-3 font-mono text-xs leading-relaxed text-muted-foreground">
                        Сначала аудио или видео конвертируется в WAV в вашем
                        браузере. Затем файл отправляется на сервер для
                        расшифровки и анализа.
                    </p>
                    <p className="mt-3 font-mono text-xs leading-relaxed text-muted-foreground">
                        Статус каждого файла появится в очереди ниже. К странице
                        результата можно вернуться через историю или проводник.
                    </p>
                </div>
                <div className="space-y-3">
                    <h2 className="text-base">Параметры обработки</h2>
                    <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-sm">
                            Разделение спикеров
                        </span>
                        <Switch
                            checked={options.diarization}
                            onCheckedChange={(checked) =>
                                setOption("diarization", checked)
                            }
                            aria-label="Разделение спикеров"
                        />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-sm">
                            Краткое содержание
                        </span>
                        <Switch
                            checked={options.summary}
                            onCheckedChange={(checked) =>
                                setOption("summary", checked)
                            }
                            aria-label="Краткое содержание"
                        />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-sm">Задачи</span>
                        <Switch
                            checked={options.tasks}
                            onCheckedChange={(checked) =>
                                setOption("tasks", checked)
                            }
                            aria-label="Задачи"
                        />
                    </div>
                </div>
            </div>
            <div className="mt-5 border-t border-border/60 pt-5 text-center">
                <Button
                    type="button"
                    size="lg"
                    disabled={!hasPendingFiles || isProcessing}
                    onClick={() => void handleUpload()}
                    className={`w-full text-sm tracking-normal normal-case shadow-md sm:w-auto sm:min-w-56`}
                >
                    {isConverting
                        ? "Конвертируем..."
                        : isUploading
                          ? "Отправляем..."
                          : "Загрузить"}
                </Button>
            </div>
        </Card>
    )
}
