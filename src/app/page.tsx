import { EmptyState } from '@lumina-w/w-ui';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl items-center justify-center p-6">
      <EmptyState
        level={1}
        title="Wavival OS"
        description="El sistema operativo interno de wavival está en construcción."
      />
    </main>
  );
}
