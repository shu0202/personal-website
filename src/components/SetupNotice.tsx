export function SetupNotice() {
  return (
    <div className="rounded-lg border border-dashed border-neutral-400 p-6 text-sm leading-6">
      <p className="font-medium">No photos yet.</p>
      <ol className="mt-2 list-decimal pl-5">
        <li>
          Add your Cloudinary keys to <code>.env.local</code> (see the README).
        </li>
        <li>
          Put photos in <code>photos/&lt;album-name&gt;/</code>.
        </li>
        <li>
          Run <code>npm run photos:sync</code>.
        </li>
      </ol>
    </div>
  );
}
