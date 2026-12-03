import { convertToWav } from "@/lib/convert-to-wav"
import { useUploadStore } from "@/lib/stores/upload-store"
import { uploadAudio, type AudioOptions } from "@/lib/upload-audio"

const runningIds = new Set<string>()

const defaultOptions: AudioOptions = {
    diarization: true,
    summary: true,
    tasks: true,
}

export async function processUploadItem(
    id: string,
    selectedOptions?: AudioOptions
): Promise<void> {
    if (runningIds.has(id)) return

    const files = useUploadStore.getState().files
    const item = files.find((file) => file.id === id)
    if (
        !item ||
        files.some(
            (file) =>
                file.status === "converting" || file.status === "uploading"
        ) ||
        item.status === "converting" ||
        item.status === "uploading" ||
        (item.status === "uploaded" && item.serverStatus !== "FAILED")
    )
        return

    runningIds.add(id)
    const options = selectedOptions ?? item.options ?? defaultOptions
    try {
        let wavFile = item.wavFile
        if (!wavFile) {
            useUploadStore.getState().setConverting(id, options)
            try {
                wavFile = await convertToWav(item.file, id)
                useUploadStore.getState().setConverted(id, wavFile)
            } catch (cause) {
                useUploadStore
                    .getState()
                    .setConversionError(
                        id,
                        cause instanceof Error
                            ? cause.message
                            : "Не удалось конвертировать файл"
                    )
                return
            }
        }

        useUploadStore.getState().setUploading(id, options)
        try {
            const job = await uploadAudio(wavFile, options)
            useUploadStore.getState().setUploaded(id, job)
        } catch (cause) {
            useUploadStore
                .getState()
                .setConversionError(
                    id,
                    cause instanceof Error
                        ? `${cause.message}. Проверьте историю перед повтором.`
                        : "Не удалось отправить файл. Проверьте историю перед повтором."
                )
        }
    } finally {
        runningIds.delete(id)
    }
}
