import { useState, type SubmitEvent } from "react"

import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
    getAudioDisplayName,
    renameAudioFile,
    type AudioFile,
} from "@/lib/audio-files"

export function RenameAudioDialog({
    file,
    onClose,
    onRenamed,
}: {
    file: AudioFile
    onClose: () => void
    onRenamed: (title: string) => void
}) {
    const currentTitle = getAudioDisplayName(file)
    const [title, setTitle] = useState(currentTitle)
    const [pending, setPending] = useState(false)
    const [error, setError] = useState<string | null>(null)

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault()
        const trimmedTitle = title.trim()
        if (!trimmedTitle || pending) return

        if (trimmedTitle === currentTitle) {
            onClose()
            return
        }

        setPending(true)
        setError(null)
        try {
            await renameAudioFile(file.id, trimmedTitle)
            onClose()
            onRenamed(trimmedTitle)
        } catch (cause) {
            setError(
                cause instanceof Error
                    ? cause.message
                    : "Не удалось переименовать файл"
            )
        } finally {
            setPending(false)
        }
    }

    return (
        <AlertDialog
            open
            onOpenChange={(open) => !open && !pending && onClose()}
        >
            <AlertDialogContent>
                <form
                    onSubmit={(event) => void handleSubmit(event)}
                    className="space-y-5"
                >
                    <AlertDialogHeader>
                        <AlertDialogTitle>Переименовать файл</AlertDialogTitle>
                        <AlertDialogDescription>
                            Укажите новое название файла "{currentTitle}".
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="space-y-2">
                        <Label htmlFor={`rename-audio-${file.id}`}>
                            Название файла
                        </Label>
                        <Input
                            id={`rename-audio-${file.id}`}
                            value={title}
                            onChange={(event) => setTitle(event.target.value)}
                            required
                            autoFocus
                            disabled={pending}
                            className="border border-border/70 bg-card px-3"
                        />
                    </div>
                    {error && (
                        <p
                            role="alert"
                            className="font-mono text-xs text-destructive"
                        >
                            {error}
                        </p>
                    )}
                    <AlertDialogFooter>
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={pending}
                            onClick={onClose}
                        >
                            Отмена
                        </Button>
                        <Button
                            type="submit"
                            disabled={!title.trim() || pending}
                        >
                            {pending ? "Сохраняем..." : "Сохранить"}
                        </Button>
                    </AlertDialogFooter>
                </form>
            </AlertDialogContent>
        </AlertDialog>
    )
}
