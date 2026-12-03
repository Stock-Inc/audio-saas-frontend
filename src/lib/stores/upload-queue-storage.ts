import type { QueuedAudioFile } from "@/lib/stores/upload-store"

const itemStoreName = "items"
const fileStoreName = "files"
const databases = new Map<string, Promise<IDBDatabase>>()

type StoredFile = { key: string; file: File }
type StoredItem = Omit<QueuedAudioFile, "file" | "wavFile"> & {
    file?: File
    wavFile?: File | null
}

export type UploadQueueChange = {
    item: QueuedAudioFile
    saveSource: boolean
    saveWav: boolean
}

function fileKey(id: string, kind: "source" | "wav") {
    return `${id}:${kind}`
}

function openDatabase(ownerId: string): Promise<IDBDatabase> {
    const cached = databases.get(ownerId)
    if (cached) return cached

    const promise = new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(`audio-saas-upload-queue:${ownerId}`, 2)
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(itemStoreName)) {
                request.result.createObjectStore(itemStoreName, {
                    keyPath: "id",
                })
            }
            if (!request.result.objectStoreNames.contains(fileStoreName)) {
                request.result.createObjectStore(fileStoreName, {
                    keyPath: "key",
                })
            }
        }
        request.onsuccess = () => {
            const database = request.result
            database.onversionchange = () => {
                database.close()
                databases.delete(ownerId)
            }
            resolve(database)
        }
        request.onerror = () => reject(request.error)
    }).catch((error: unknown) => {
        databases.delete(ownerId)
        throw error
    })

    databases.set(ownerId, promise)
    return promise
}

export async function readUploadQueue(
    ownerId: string
): Promise<QueuedAudioFile[]> {
    const database = await openDatabase(ownerId)
    const { items, files } = await new Promise<{
        items: StoredItem[]
        files: StoredFile[]
    }>((resolve, reject) => {
        const transaction = database.transaction(
            [itemStoreName, fileStoreName],
            "readonly"
        )
        const itemRequest = transaction.objectStore(itemStoreName).getAll()
        const fileRequest = transaction.objectStore(fileStoreName).getAll()
        transaction.oncomplete = () =>
            resolve({
                items: itemRequest.result as StoredItem[],
                files: fileRequest.result as StoredFile[],
            })
        transaction.onerror = () => reject(transaction.error)
        transaction.onabort = () => reject(transaction.error)
    })

    const storedFiles = new Map(files.map((entry) => [entry.key, entry.file]))
    const restored = items.map((item) => ({
        ...item,
        file: storedFiles.get(fileKey(item.id, "source")) ?? item.file,
        wavFile:
            storedFiles.get(fileKey(item.id, "wav")) ?? item.wavFile ?? null,
    })) as QueuedAudioFile[]

    // Migrate items saved before files were moved to their own object store.
    const legacy = restored.filter((item) =>
        items.some(
            (stored) => stored.id === item.id && stored.file instanceof File
        )
    )
    if (legacy.length > 0) {
        await writeUploadQueueChanges(
            ownerId,
            legacy.map((item) => ({
                item,
                saveSource: true,
                saveWav: item.wavFile !== null,
            })),
            []
        )
    }
    return restored
}

export async function writeUploadQueueChanges(
    ownerId: string,
    changed: UploadQueueChange[],
    removedIds: string[]
): Promise<void> {
    const database = await openDatabase(ownerId)
    return new Promise((resolve, reject) => {
        const transaction = database.transaction(
            [itemStoreName, fileStoreName],
            "readwrite"
        )
        const items = transaction.objectStore(itemStoreName)
        const files = transaction.objectStore(fileStoreName)
        transaction.oncomplete = () => resolve()
        transaction.onerror = () => reject(transaction.error)
        transaction.onabort = () => reject(transaction.error)

        for (const { item, saveSource, saveWav } of changed) {
            const { file, wavFile, ...metadata } = item
            items.put(metadata)
            if (saveSource) files.put({ key: fileKey(item.id, "source"), file })
            if (saveWav) {
                if (wavFile)
                    files.put({ key: fileKey(item.id, "wav"), file: wavFile })
                else files.delete(fileKey(item.id, "wav"))
            }
        }
        for (const id of removedIds) {
            items.delete(id)
            files.delete(fileKey(id, "source"))
            files.delete(fileKey(id, "wav"))
        }
    })
}
