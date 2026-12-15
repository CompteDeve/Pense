/** Affiche un texte traduit où les parties entre <b>…</b> sont en gras. */
export function Rich({ text, strongClassName = "font-semibold text-navy" }: { text: string; strongClassName?: string }) {
  const parts = text.split(/<b>(.*?)<\/b>/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <strong key={i} className={strongClassName}>
            {p}
          </strong>
        ) : (
          p
        ),
      )}
    </>
  );
}
