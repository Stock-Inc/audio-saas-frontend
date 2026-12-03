import { useEffect } from "react"

import { PageHeading } from "@/components/page-heading"
import { useAuthStore } from "@/lib/stores/auth-store"
import { useUploadStore } from "@/lib/stores/upload-store"
import { MediaDropzone } from "@/pages/recordings/upload/media-dropzone"
import { ProcessingSettings } from "@/pages/recordings/upload/processing-settings"
import { UploadQueue } from "@/pages/recordings/upload/upload-queue"

export function UploadPage() {
    const ownerId = useAuthStore((state) => state.profile?.id)
    const storedOwnerId = useUploadStore((state) => state.ownerId)
    const hydrated = useUploadStore((state) => state.hydrated)
    const persistenceError = useUploadStore((state) => state.persistenceError)

    useEffect(() => {
        if (ownerId === undefined || ownerId === null) return
        void useUploadStore.getState().hydrateForUser(String(ownerId))
    }, [ownerId])

    const queueReady = hydrated && storedOwnerId === String(ownerId)

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <PageHeading title="Загрузите аудио или видео" />
            {queueReady ? (
                <>
                    {persistenceError && (
                        <p
                            role="alert"
                            className="mb-3 font-mono text-xs text-destructive"
                        >
                            {persistenceError}
                        </p>
                    )}
                    <div className="grid gap-3 md:grid-cols-2 md:items-start">
                        <MediaDropzone />
                        <ProcessingSettings />
                    </div>
                    <UploadQueue />
                </>
            ) : (
                <p
                    role="status"
                    className="font-mono text-sm text-muted-foreground"
                >
                    Восстанавливаем очередь файлов...
                </p>
            )}
        </div>
    )
}
