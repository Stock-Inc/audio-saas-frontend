import { useEffect, useState } from "react"
import { useLocation } from "react-router"

import { FileBrowserList } from "@/components/file-browser/file-browser-list"
import { ContextMenuHint } from "@/components/file-browser/context-menu-hint"
import { FileBrowserSkeleton } from "@/components/file-browser/file-browser-skeleton"
import { FileBrowserToolbar } from "@/components/file-browser/file-browser-toolbar"
import { Button } from "@/components/ui/button"
import {
    getAudioFiles,
    getFolderChildren,
    moveAudioToFolder,
    type AudioFile,
    type Folder,
} from "@/lib/audio-files"
import type { DraggedItem } from "@/lib/file-browser-drag"

export type FolderPathItem = Pick<Folder, "id" | "name">

export function FileBrowser({ folderId = null }: { folderId?: string | null }) {
    const location = useLocation()
    const statePath = (
        location.state as { folderPath?: FolderPathItem[] } | null
    )?.folderPath
    const path = folderId
        ? statePath?.at(-1)?.id === folderId
            ? statePath
            : [{ id: folderId, name: "Папка" }]
        : []
    const parentFolderId =
        folderId && statePath?.at(-1)?.id === folderId
            ? (statePath.at(-2)?.id ?? null)
            : undefined
    const [folders, setFolders] = useState<Folder[]>([])
    const [files, setFiles] = useState<AudioFile[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [moveError, setMoveError] = useState<string | null>(null)
    const [moving, setMoving] = useState(false)
    const [version, setVersion] = useState(0)

    useEffect(() => {
        const controller = new AbortController()
        void Promise.all([
            getFolderChildren(folderId, controller.signal),
            getAudioFiles(controller.signal, folderId),
        ])
            .then(([childFolders, childFiles]) => {
                if (controller.signal.aborted) return
                setFolders(childFolders)
                setFiles(childFiles)
                setError(null)
                setLoading(false)
            })
            .catch((cause: unknown) => {
                if (controller.signal.aborted) return
                setError(
                    cause instanceof Error
                        ? cause.message
                        : "Не удалось загрузить папку"
                )
                setLoading(false)
            })

        return () => controller.abort()
    }, [folderId, version])

    function retry() {
        setLoading(true)
        setError(null)
        setVersion((current) => current + 1)
    }

    async function moveItem(item: DraggedItem, targetFolderId: string | null) {
        if (item.sourceFolderId === targetFolderId || moving) return
        if (item.kind === "folder") {
            setMoveError("Перемещение папок пока не подключено к серверу")
            return
        }

        setMoving(true)
        setMoveError(null)
        try {
            await moveAudioToFolder(item.id, targetFolderId)
            retry()
        } catch (cause) {
            setMoveError(
                cause instanceof Error
                    ? cause.message
                    : "Не удалось переместить файл"
            )
        } finally {
            setMoving(false)
        }
    }

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <ContextMenuHint />
            <FileBrowserToolbar
                path={path}
                folderId={folderId}
                onCreated={retry}
                onMove={moveItem}
            />
            {moveError && (
                <p
                    role="alert"
                    className="mb-3 font-mono text-xs text-destructive"
                >
                    {moveError}
                </p>
            )}
            {loading ? (
                <FileBrowserSkeleton
                    hasParentFolder={parentFolderId !== undefined}
                />
            ) : error ? (
                <div className="w-full space-y-3 border border-border/60 bg-card p-5">
                    <p
                        className="font-mono text-sm text-destructive"
                        role="alert"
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
            ) : (
                <FileBrowserList
                    folders={folders}
                    files={files}
                    path={path}
                    parentFolderId={parentFolderId}
                    onChanged={retry}
                    onRenameAudio={(id, title) =>
                        setFiles((current) =>
                            current.map((file) =>
                                file.id === id ? { ...file, title } : file
                            )
                        )
                    }
                    onDeleteAudio={(id) =>
                        setFiles((current) =>
                            current.filter((file) => file.id !== id)
                        )
                    }
                    currentFolderId={folderId}
                    onMove={moveItem}
                />
            )}
        </div>
    )
}
