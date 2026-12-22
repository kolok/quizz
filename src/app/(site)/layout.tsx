import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getCurrentUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 bg-white shadow-sm">
        <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
          <Logo />
          <div className="flex items-center gap-4 text-sm font-semibold text-gray-700">
            <Link href="/discover" className="hover:text-brand">
              Découvrir
            </Link>
            {user && (
              <Link href="/quizzes" className="hover:text-brand">
                Mes quiz
              </Link>
            )}
            {user && (
              <Link href="/reports" className="hover:text-brand">
                Rapports
              </Link>
            )}
          </div>
          <div className="ml-auto flex items-center gap-3 text-sm">
            {user ? (
              <>
                <span className="hidden text-gray-600 sm:inline">{user.name}</span>
                <form action={logout}>
                  <button className="btn-secondary text-sm">Déconnexion</button>
                </form>
              </>
            ) : (
              <>
                <Link href="/login" className="btn-secondary text-sm">
                  Connexion
                </Link>
                <Link href="/register" className="btn-primary text-sm">
                  Créer un compte
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
