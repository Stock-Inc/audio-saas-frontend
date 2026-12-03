import { RiSearchLine } from "@remixicon/react"
import { Link, NavLink, useLocation, useNavigate } from "react-router"

import { Button, buttonVariants } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuthStore } from "@/lib/stores/auth-store"

const navigation = [
    { label: "Обзор", to: "/" },
    { label: "Записи", to: "/recordings" },
    { label: "История", to: "/history" },
]

export function AppHeader({ compact = false }: { compact?: boolean }) {
    const navigate = useNavigate()
    const location = useLocation()
    const currentQuery =
        location.pathname === "/search"
            ? (new URLSearchParams(location.search).get("q") ?? "")
            : ""
    const displayName = useAuthStore(
        (state) => state.profile?.username ?? state.profile?.email
    )

    return (
        <header className="border-b border-border/60 bg-card p-2">
            <div className="mx-auto flex min-h-10 w-full max-w-7xl flex-wrap items-center gap-y-2 px-5 sm:px-7">
                <Link
                    to="/"
                    className="shrink-0 font-serif text-lg leading-none text-foreground"
                >
                    <span className="mr-1 text-primary">⌁</span>
                    SaaS
                </Link>
                {!compact && (
                    <>
                        <nav
                            className="order-3 flex w-full items-center gap-3 overflow-x-auto md:order-none md:ml-10 md:w-auto md:gap-6"
                            aria-label="Основная навигация"
                        >
                            <Link
                                to="/upload"
                                className={buttonVariants({
                                    size: "xs",
                                    className:
                                        "font-mono text-sm tracking-normal normal-case",
                                })}
                            >
                                + Загрузить файл
                            </Link>
                            {navigation.map((item) => (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    end={item.to === "/"}
                                    className={({ isActive }) =>
                                        `shrink-0 font-mono text-sm transition-colors hover:text-foreground ${isActive ? "text-foreground" : "text-muted-foreground"}`
                                    }
                                >
                                    {item.label}
                                </NavLink>
                            ))}
                        </nav>
                        <form
                            key={currentQuery}
                            className="order-4 flex w-full min-w-0 items-center gap-1 md:order-none md:ml-6 md:w-48 lg:w-56"
                            role="search"
                            onSubmit={(event) => {
                                event.preventDefault()
                                const query = String(
                                    new FormData(event.currentTarget).get(
                                        "q"
                                    ) ?? ""
                                ).trim()
                                navigate(
                                    query
                                        ? `/search?q=${encodeURIComponent(query)}`
                                        : "/search"
                                )
                            }}
                        >
                            <Input
                                name="q"
                                type="search"
                                defaultValue={currentQuery}
                                aria-label="Поиск по записям"
                                placeholder="Поиск по записям"
                                className="h-9 min-w-0 flex-1 border border-border/70 bg-background px-2 font-mono text-xs"
                            />
                            <Button
                                type="submit"
                                size="icon-sm"
                                variant="secondary"
                                aria-label="Найти записи"
                            >
                                <RiSearchLine
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </Button>
                        </form>
                        <span
                            className="order-2 ml-auto max-w-40 truncate font-mono text-sm text-foreground md:order-none md:max-w-56"
                            title={displayName}
                        >
                            {displayName}
                        </span>
                    </>
                )}
            </div>
        </header>
    )
}
