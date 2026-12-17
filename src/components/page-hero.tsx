/** Cabeçalho das páginas: título, uma linha de contexto e um conteúdo opcional. */
export function PageHero({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="border-b bg-gradient-to-b from-emerald-500/15 to-transparent">
      <div className="mx-auto max-w-3xl px-4 pb-6 pt-8 sm:pt-10">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {title}
          </h1>
          {action}
        </div>
        <p className="mt-1 min-h-6 text-muted-foreground">{subtitle}</p>
        {children && <div className="mt-5">{children}</div>}
      </div>
    </div>
  );
}
