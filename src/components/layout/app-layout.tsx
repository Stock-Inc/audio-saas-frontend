import { Outlet } from "react-router"

import { AppHeader } from "@/components/layout/app-header"

export function AppLayout() {
    return (
        <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
            <AppHeader />
            <main className="app-scrollbar mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col overflow-y-auto px-5 py-8 sm:px-7">
                <Outlet />
            </main>
        </div>
    )
}
