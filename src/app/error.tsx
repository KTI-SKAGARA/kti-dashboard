"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-4 text-center">
      <h2 className="text-[17px] font-semibold text-foreground">
        Terjadi kesalahan
      </h2>
      <p className="mt-2 max-w-md text-sm font-medium text-muted">
        {error.message || "App mengalami error yang tidak terduga."}
      </p>
      <button onClick={reset} className="btn btn-primary mt-5 min-h-[44px] px-4 py-2 text-sm">
        Coba Lagi
      </button>
    </div>
  );
}
