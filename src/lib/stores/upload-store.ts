import { create } from "zustand"
import {
    readUploadQueue,
    writeUploadQueueChanges,
} from "@/lib/stores/upload-queue-storage"
import type {
    AudioJob,
    AudioOptions,
    AudioStatus,
    AudioStatusResponse,
} from "@/lib/upload-audio"

export type QueuedAudioFile = {
    id: string
    addedAt: number
    file: File
    wavFile: File | null
    options: AudioOptions | null
    status:
        "queued" | "converting" | "ready" | "uploading" | "uploaded" | "error"
    error: string | null
    serverId: string | null
    requestId: string | null
    recordId: string | null
    serverStatus: AudioStatus | null
    pollError: string | null
}

type UploadState = {
    files: QueuedAudioFile[]
    ownerId: string | null
    hydrated: boolean
    persistenceError: string | null
    hydrateForUser: (ownerId: string) => Promise<void>
    addFiles: (files: File[]) => void
    removeFile: (id: string) => void
    setConverting: (id: string, options: AudioOptions) => void
    setConverted: (id: string, wavFile: File) => void
    setUploading: (id: string, options: AudioOptions) => void
    setUploaded: (id: string, job: AudioJob) => void
    setServerStatus: (id: string, job: AudioStatusResponse) => void
    setPollError: (id: string, error: string) => void
    setConversionError: (id: string, error: string) => void
}

function shouldPersist(item: QueuedAudioFile) {
    return item.serverStatus !== "COMPLETED"
}

function restoreItem(item: QueuedAudioFile): QueuedAudioFile | null {
    if (!item || typeof item.id !== "string" || !(item.file instanceof File)) {
        return null
    }
    if (item.serverStatus === "COMPLETED") return null

    const interrupted =
        item.status === "converting" || item.status === "uploading"
    return {
        ...item,
        addedAt: item.addedAt ?? Date.now(),
        options: item.options ?? null,
        status: interrupted ? "error" : item.status,
        error: interrupted
            ? "Операция прервалась при закрытии страницы. Проверьте историю перед повтором."
            : item.error,
    }
}

const hydrationTasks = new Map<string, Promise<void>>()

export const useUploadStore = create<UploadState>((set, get) => ({
    files: [],
    ownerId: null,
    hydrated: false,
    persistenceError: null,
    hydrateForUser: (ownerId) => {
        if (get().ownerId === ownerId && get().hydrated)
            return Promise.resolve()
        const existing = hydrationTasks.get(ownerId)
        if (existing) {
            if (get().ownerId !== ownerId) {
                set({
                    ownerId,
                    hydrated: false,
                    files: [],
                    persistenceError: null,
                })
            }
            return existing
        }

        set({ ownerId, hydrated: false, files: [], persistenceError: null })
        const task = readUploadQueue(ownerId)
            .then((items) => {
                if (get().ownerId !== ownerId) return
                set({
                    files: items
                        .map(restoreItem)
                        .filter(
                            (item): item is QueuedAudioFile => item !== null
                        )
                        .sort((a, b) => a.addedAt - b.addedAt),
                    hydrated: true,
                })
            })
            .catch(() => {
                if (get().ownerId !== ownerId) return
                set({
                    hydrated: true,
                    persistenceError:
                        "Не удалось открыть хранилище файлов. Очередь не сохранится после обновления страницы.",
                })
            })
            .finally(() => hydrationTasks.delete(ownerId))
        hydrationTasks.set(ownerId, task)
        return task
    },
    addFiles: (files) =>
        set((state) => ({
            files: [
                ...state.files,
                ...files.map((file, index) => ({
                    id: crypto.randomUUID(),
                    addedAt: Date.now() + index,
                    file,
                    wavFile: null,
                    options: null,
                    status: "queued" as const,
                    error: null,
                    serverId: null,
                    requestId: null,
                    recordId: null,
                    serverStatus: null,
                    pollError: null,
                })),
            ],
        })),
    removeFile: (id) =>
        set((state) => ({
            files: state.files.filter((item) => item.id !== id),
        })),
    setConverting: (id, options) =>
        set((state) => ({
            files: state.files.map((item) =>
                item.id === id
                    ? {
                          ...item,
                          status: "converting",
                          options,
                          error: null,
                          pollError: null,
                          serverId: null,
                          requestId: null,
                          recordId: null,
                          serverStatus: null,
                      }
                    : item
            ),
        })),
    setConverted: (id, wavFile) =>
        set((state) => ({
            files: state.files.map((item) =>
                item.id === id
                    ? { ...item, status: "ready", wavFile, error: null }
                    : item
            ),
        })),
    setUploading: (id, options) =>
        set((state) => ({
            files: state.files.map((item) =>
                item.id === id
                    ? {
                          ...item,
                          status: "uploading",
                          options,
                          error: null,
                          pollError: null,
                          serverId: null,
                          requestId: null,
                          recordId: null,
                          serverStatus: null,
                      }
                    : item
            ),
        })),
    setUploaded: (id, job) =>
        set((state) => ({
            files: state.files.map((item) =>
                item.id === id
                    ? {
                          ...item,
                          status: "uploaded",
                          error:
                              job.status === "FAILED"
                                  ? job.errorMessage ||
                                    "Обработка завершилась ошибкой"
                                  : null,
                          serverId: job.id,
                          requestId: job.requestId,
                          recordId: job.recordId,
                          serverStatus: job.status,
                          pollError: null,
                      }
                    : item
            ),
        })),
    setServerStatus: (id, job) =>
        set((state) => ({
            files: state.files.map((item) => {
                if (item.id !== id) return item
                const error =
                    job.status === "FAILED"
                        ? job.errorMessage || "Обработка завершилась ошибкой"
                        : null
                if (
                    item.serverStatus === job.status &&
                    item.error === error &&
                    item.pollError === null
                )
                    return item
                return {
                    ...item,
                    serverStatus: job.status,
                    error,
                    pollError: null,
                }
            }),
        })),
    setPollError: (id, error) =>
        set((state) => ({
            files: state.files.map((item) =>
                item.id === id && item.pollError !== error
                    ? { ...item, pollError: error }
                    : item
            ),
        })),
    setConversionError: (id, error) =>
        set((state) => ({
            files: state.files.map((item) =>
                item.id === id ? { ...item, status: "error", error } : item
            ),
        })),
}))

let writeTask: Promise<void> = Promise.resolve()
useUploadStore.subscribe((state, previous) => {
    if (
        !state.hydrated ||
        !previous.hydrated ||
        !state.ownerId ||
        state.ownerId !== previous.ownerId ||
        state.files === previous.files
    )
        return

    const before = new Map(
        previous.files.filter(shouldPersist).map((item) => [item.id, item])
    )
    const after = new Map(
        state.files.filter(shouldPersist).map((item) => [item.id, item])
    )
    const changed = [...after.values()]
        .filter((item) => before.get(item.id) !== item)
        .map((item) => ({
            item,
            saveSource: before.get(item.id)?.file !== item.file,
            saveWav: before.get(item.id)?.wavFile !== item.wavFile,
        }))
    const removedIds = [...before.keys()].filter((id) => !after.has(id))
    if (changed.length === 0 && removedIds.length === 0) return

    const ownerId = state.ownerId
    writeTask = writeTask
        .then(() => writeUploadQueueChanges(ownerId, changed, removedIds))
        .catch(() => {
            if (useUploadStore.getState().ownerId === ownerId) {
                useUploadStore.setState({
                    persistenceError:
                        "Не удалось сохранить файлы в браузере. Возможно, закончилось место: после обновления страницы часть очереди пропадёт.",
                })
            }
        })
})
