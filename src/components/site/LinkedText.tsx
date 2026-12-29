/** Text aus Chat-Nachrichten, in dem Links zum Antippen sind. */
export function LinkedText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https:\/\/[^\s<>"]+[^\s<>".,;:!?)])/).map((part, i) =>
        i % 2 ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-4">{part}</a> : part,
      )}
    </>
  );
}
