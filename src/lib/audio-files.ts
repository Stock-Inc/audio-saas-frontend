import type { AudioStatus } from "@/lib/upload-audio"

export type Folder = {
    id: string
    name: string
    parentId: string | null
    createdAt: string
    updatedAt: string
}
export type Tag = { id: string; name: string }

export interface AudioFile {
    id: string
    title?: string | null
    requestId: string
    recordId: string
    processingJobId: string | null
    originalFilename: string
    contentType: string
    sizeBytes: number
    status: AudioStatus
    errorMessage: string | null
    folder: Folder | null
    tags: Tag[]
    resultAvailable: boolean
    resultFilename: string | null
    resultSizeBytes: number | null
    createdAt: string
    updatedAt: string
}

export interface TrashedAudioFile {
    audio: AudioFile
    deletedAt: string
    expiresAt: string
}

export async function getTrashedAudioFiles(
    signal?: AbortSignal
): Promise<TrashedAudioFile[]> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(`${backendUrl}/api/v1/audio/trash`, {
        credentials: "include",
        headers: { Accept: "application/json" },
        signal,
    })
    if (!response.ok) {
        throw new Error(
            `Не удалось загрузить корзину (HTTP ${response.status})`
        )
    }
    const entries = (await response.json()) as TrashedAudioFile[]
    if (!Array.isArray(entries)) {
        throw new Error("Сервер вернул некорректный список файлов в корзине")
    }
    return entries
}

export async function clearAudioTrash(): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(`${backendUrl}/api/v1/audio/trash`, {
        method: "DELETE",
        credentials: "include",
    })
    if (!response.ok) {
        throw new Error(
            response.status === 401
                ? "Для очистки корзины требуется авторизация"
                : `Не удалось очистить корзину (HTTP ${response.status})`
        )
    }
}

export async function trashAudioFile(audioId: string): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(
        `${backendUrl}/api/v1/audio/${encodeURIComponent(audioId)}`,
        { method: "DELETE", credentials: "include" }
    )
    if (response.status !== 204) {
        const messages: Record<number, string> = {
            400: "Некорректный идентификатор файла",
            401: "Для удаления требуется авторизация",
            404: "Файл недоступен",
        }
        throw new Error(
            messages[response.status] ??
                `Не удалось переместить файл в корзину (HTTP ${response.status})`
        )
    }
}

export async function trashAudioFiles(audioIds: string[]): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(`${backendUrl}/api/v1/audio/trash`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioIds }),
    })
    if (!response.ok) {
        throw new Error(
            response.status === 401
                ? "Для удаления требуется авторизация"
                : `Не удалось переместить файлы в корзину (HTTP ${response.status})`
        )
    }
}

export async function restoreAudioFile(audioId: string): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(
        `${backendUrl}/api/v1/audio/${encodeURIComponent(audioId)}/restore`,
        { method: "POST", credentials: "include" }
    )
    if (!response.ok) {
        const messages: Record<number, string> = {
            400: "Некорректный идентификатор файла",
            401: "Для восстановления требуется авторизация",
            404: "Файл недоступен в корзине",
        }
        throw new Error(
            messages[response.status] ??
                `Не удалось восстановить файл (HTTP ${response.status})`
        )
    }
}

export function getAudioDisplayName(file: AudioFile): string {
    return file.title?.trim() || file.originalFilename
}

export type TranscriptExportFormat = "txt" | "srt" | "vtt"

function saveDownload(
    response: Response,
    preferredName: string,
    preferHeader = true
) {
    const disposition = response.headers.get("Content-Disposition")
    const encodedName = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
    let headerName: string | undefined
    if (encodedName) {
        try {
            headerName = decodeURIComponent(encodedName)
        } catch {
            headerName = undefined
        }
    }
    headerName ??= disposition?.match(/filename="?([^";]+)"?/i)?.[1]

    return response.blob().then((blob) => {
        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = (preferHeader && headerName) || preferredName
        document.body.append(link)
        link.click()
        link.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    })
}

export async function downloadAudioResult(
    audioId: string,
    resultFilename?: string | null
): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(
        `${backendUrl}/api/v1/audio/${encodeURIComponent(audioId)}/result`,
        { credentials: "include" }
    )
    if (!response.ok) {
        const messages: Record<number, string> = {
            400: "Некорректный идентификатор файла",
            401: "Для скачивания требуется авторизация",
            404: "Результат недоступен",
            409: "Результат ещё не готов",
        }
        throw new Error(
            messages[response.status] ??
                `Не удалось скачать результат (HTTP ${response.status})`
        )
    }

    await saveDownload(
        response,
        resultFilename || `result-${audioId}.json`,
        !resultFilename
    )
}

export async function downloadAudioTranscript(
    audioId: string,
    format: TranscriptExportFormat,
    originalFilename?: string
): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const params = new URLSearchParams({ format })
    const response = await fetch(
        `${backendUrl}/api/v1/audio/${encodeURIComponent(audioId)}/transcript/export?${params}`,
        { credentials: "include" }
    )
    if (!response.ok) {
        const messages: Record<number, string> = {
            400: "Некорректный формат или идентификатор файла",
            401: "Для скачивания требуется авторизация",
            404: "Транскрипт не найден",
            409: "Транскрипт ещё не готов",
        }
        throw new Error(
            messages[response.status] ??
                `Не удалось скачать транскрипт (HTTP ${response.status})`
        )
    }

    const baseName =
        originalFilename?.replace(/\.[^.]+$/, "") || `transcript-${audioId}`
    await saveDownload(response, `${baseName}.${format}`)
}

export interface TranscriptSegment {
    index: number
    id: number
    speaker: string
    start: number
    end: number
    text: string
}

export interface AudioTranscript {
    segments: TranscriptSegment[]
}

export type TranscriptCorrection = Pick<
    TranscriptSegment,
    "index" | "text" | "speaker"
>

export async function updateAudioTranscript(
    audioId: string,
    segments: TranscriptCorrection[]
): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(
        `${backendUrl}/api/v1/audio/${encodeURIComponent(audioId)}/transcript`,
        {
            method: "PATCH",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ segments }),
        }
    )
    if (!response.ok) {
        const messages: Record<number, string> = {
            400: "Некорректные данные расшифровки",
            401: "Для изменения требуется авторизация",
            404: "Файл недоступен",
            409: "Расшифровку пока нельзя изменить",
        }
        throw new Error(
            messages[response.status] ??
                `Не удалось сохранить расшифровку (HTTP ${response.status})`
        )
    }
}

export interface AudioAnalysis {
    summary: string
    topics: string[]
    keyPoints: string[]
    decisions: string[]
    tasks: { text: string; assignee: string }[]
}

export async function getAudioAnalysis(
    audioId: string,
    signal?: AbortSignal
): Promise<AudioAnalysis | null> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(
        `${backendUrl}/api/v1/audio/${encodeURIComponent(audioId)}/analysis`,
        {
            credentials: "include",
            headers: { Accept: "application/json" },
            signal,
        }
    )
    if (response.status === 204) return null
    if (!response.ok) {
        const messages: Record<number, string> = {
            400: "Некорректный идентификатор загрузки",
            401: "Для просмотра анализа требуется авторизация",
            404: "Файл не найден",
            409: "Результат обработки пока недоступен",
        }
        throw new Error(
            messages[response.status] ??
                `Не удалось загрузить анализ (HTTP ${response.status})`
        )
    }

    const analysis = (await response.json()) as AudioAnalysis
    if (
        !analysis ||
        typeof analysis.summary !== "string" ||
        !Array.isArray(analysis.topics) ||
        !Array.isArray(analysis.keyPoints) ||
        !Array.isArray(analysis.decisions) ||
        !Array.isArray(analysis.tasks)
    ) {
        throw new Error("Сервер вернул некорректный анализ")
    }
    return analysis
}

export async function getAudioFile(
    audioId: string,
    signal?: AbortSignal
): Promise<AudioFile> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(
        `${backendUrl}/api/v1/audio/${encodeURIComponent(audioId)}`,
        {
            credentials: "include",
            headers: { Accept: "application/json" },
            signal,
        }
    )
    if (!response.ok) {
        throw new Error(`Не удалось загрузить запись (HTTP ${response.status})`)
    }

    const file = (await response.json()) as AudioFile
    if (
        !file ||
        ![
            "RECEIVED",
            "FORWARDED",
            "PROCESSING",
            "COMPLETED",
            "FAILED",
        ].includes(file.status)
    ) {
        throw new Error("Сервер вернул некорректные данные записи")
    }
    return file
}

export async function getAudioTranscript(
    audioId: string,
    signal?: AbortSignal
): Promise<AudioTranscript> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(
        `${backendUrl}/api/v1/audio/${encodeURIComponent(audioId)}/transcript`,
        {
            credentials: "include",
            headers: { Accept: "application/json" },
            signal,
        }
    )
    if (!response.ok) {
        const messages: Record<number, string> = {
            400: "Некорректный идентификатор файла",
            401: "Для просмотра результата требуется авторизация",
            404: "Файл недоступен",
            409: "Транскрипт пока недоступен. Попробуйте позже.",
        }
        throw new Error(
            messages[response.status] ??
                `Не удалось загрузить транскрипт (HTTP ${response.status})`
        )
    }

    const transcript = (await response.json()) as AudioTranscript
    if (!transcript || !Array.isArray(transcript.segments)) {
        throw new Error("Сервер вернул некорректный транскрипт")
    }
    return transcript
}

export async function getAudioFiles(
    signal?: AbortSignal,
    folderId?: string | null
): Promise<AudioFile[]> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) {
        throw new Error("Не задан адрес сервера")
    }

    const query =
        folderId === undefined
            ? ""
            : `?folderId=${encodeURIComponent(folderId ?? "null")}`
    const response = await fetch(`${backendUrl}/api/v1/audio${query}`, {
        credentials: "include",
        headers: { Accept: "application/json" },
        signal,
    })

    if (!response.ok) {
        throw new Error(
            `Не удалось загрузить историю (HTTP ${response.status})`
        )
    }

    const files = (await response.json()) as AudioFile[]
    if (!Array.isArray(files)) {
        throw new Error("Сервер вернул некорректную историю загрузок")
    }
    return files
}

export async function searchAudioFiles(
    query: string,
    offset: number,
    signal?: AbortSignal
): Promise<AudioFile[]> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const params = new URLSearchParams({ q: query, offset: String(offset) })
    const response = await fetch(
        `${backendUrl}/api/v1/audio/search?${params}`,
        {
            credentials: "include",
            headers: { Accept: "application/json" },
            signal,
        }
    )
    if (!response.ok) {
        throw new Error(
            response.status === 400
                ? "Некорректный поисковый запрос"
                : `Не удалось выполнить поиск (HTTP ${response.status})`
        )
    }

    const files = (await response.json()) as AudioFile[]
    if (!Array.isArray(files)) {
        throw new Error("Сервер вернул некорректные результаты поиска")
    }
    return files
}

export async function getFolderChildren(
    folderId: string | null,
    signal?: AbortSignal
): Promise<Folder[]> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) {
        throw new Error("Не задан адрес сервера")
    }

    const response = await fetch(
        `${backendUrl}/api/v1/folders/${encodeURIComponent(folderId ?? "null")}/children`,
        {
            credentials: "include",
            headers: { Accept: "application/json" },
            signal,
        }
    )
    if (!response.ok) {
        throw new Error(`Не удалось загрузить папки (HTTP ${response.status})`)
    }

    const folders = (await response.json()) as Folder[]
    if (!Array.isArray(folders)) {
        throw new Error("Сервер вернул некорректный список папок")
    }
    return folders
}

export async function createAudioFolder(
    name: string,
    parentId: string | null
): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(`${backendUrl}/api/v1/folders`, {
        method: "POST",
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
        },
        body: JSON.stringify({ name, parentId }),
    })
    if (!response.ok) {
        throw new Error(`Не удалось создать папку (HTTP ${response.status})`)
    }
}

export async function deleteAudioFolder(id: string): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(
        `${backendUrl}/api/v1/folders/${encodeURIComponent(id)}`,
        {
            method: "DELETE",
            credentials: "include",
        }
    )
    if (!response.ok) {
        throw new Error(`Не удалось удалить папку (HTTP ${response.status})`)
    }
}

export async function renameAudioFolder(
    id: string,
    name: string
): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(
        `${backendUrl}/api/v1/folders/${encodeURIComponent(id)}`,
        {
            method: "PATCH",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name }),
        }
    )
    if (!response.ok) {
        throw new Error(
            `Не удалось переименовать папку (HTTP ${response.status})`
        )
    }
}

export async function renameAudioFile(
    audioId: string,
    title: string
): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(
        `${backendUrl}/api/v1/audio/${encodeURIComponent(audioId)}`,
        {
            method: "PATCH",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title }),
        }
    )
    if (!response.ok) {
        const messages: Record<number, string> = {
            400: "Некорректный идентификатор или название файла",
            401: "Для переименования требуется авторизация",
            404: "Файл недоступен",
        }
        throw new Error(
            messages[response.status] ??
                `Не удалось переименовать файл (HTTP ${response.status})`
        )
    }
}

export async function moveAudioToFolder(
    audioId: string,
    folderId: string | null
): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(
        `${backendUrl}/api/v1/audio/${encodeURIComponent(audioId)}/folder`,
        {
            method: "PUT",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ folderId }),
        }
    )
    if (!response.ok) {
        throw new Error(`Не удалось переместить файл (HTTP ${response.status})`)
    }
}

export async function moveAudioFilesToFolder(
    audioIds: string[],
    folderId: string | null
): Promise<void> {
    const backendUrl = import.meta.env.VITE_BACKEND_URL?.trim().replace(
        /\/+$/,
        ""
    )
    if (!backendUrl) throw new Error("Не задан адрес сервера")

    const response = await fetch(`${backendUrl}/api/v1/audio/folder`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioIds, folderId }),
    })
    if (!response.ok) {
        throw new Error(
            `Не удалось переместить файлы (HTTP ${response.status})`
        )
    }
}
