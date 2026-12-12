"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="py-24 text-center">
      <h1 className="text-2xl font-semibold">The photos cannot load now.</h1>
      <p className="mt-2 text-neutral-500">Please try again in a moment.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-full border border-neutral-400 px-5 py-2 text-sm hover:bg-neutral-200 dark:hover:bg-neutral-800"
      >
        Try again
      </button>
    </div>
  );
}
