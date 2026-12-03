import { useState } from "react"

import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { useAuthStore } from "@/lib/stores/auth-store"

const storagePrefix = "audio-saas-context-menu-hint:"

function wasShown(userId: string) {
    try {
        return localStorage.getItem(`${storagePrefix}${userId}`) === "1"
    } catch {
        return false
    }
}

export function ContextMenuHint() {
    const userId = useAuthStore((state) => state.profile?.id)
    const [dismissedFor, setDismissedFor] = useState<string | null>(null)
    const id = userId == null ? null : String(userId)
    const open = id !== null && dismissedFor !== id && !wasShown(id)

    function dismiss() {
        if (id === null) return
        setDismissedFor(id)
        try {
            localStorage.setItem(`${storagePrefix}${id}`, "1")
        } catch {
            // The hint stays dismissed until this page is closed.
        }
    }

    return (
        <AlertDialog
            open={open}
            onOpenChange={(next) => !next && dismiss()}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        Действия с файлами и папками
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        Нажмите правой кнопкой мыши на файл или папку, чтобы
                        открыть контекстное меню. На телефоне нажмите и
                        удерживайте элемент. В меню можно открыть, переименовать
                        или удалить элемент, а для готового файла — скачать
                        результат. Для перетаскивания используйте ручку рядом с
                        элементом.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <Button
                        type="button"
                        onClick={dismiss}
                    >
                        Понятно
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}
