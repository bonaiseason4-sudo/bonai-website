// A question's text with its ___ drawn as a blank line.
export function BlankText({ text }: { text: string }) {
  const parts = text.split(/_{3,}/)
  return parts.map((part, index) => (
    <span key={index}>
      {index > 0 && <span className="quiz-blank" role="img" aria-label="فراغ" />}
      {part}
    </span>
  ))
}
