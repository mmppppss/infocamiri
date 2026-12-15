import ReactMarkdown from 'react-markdown'

export default function MarkdownPreview({ value }) {
  if (!value || !value.trim()) {
    return (
      <p class="rounded-lg border border-dashed border-gray-700 px-4 py-10 text-center text-sm text-gray-500">
        La vista previa aparecerá aquí.
      </p>
    )
  }

  return (
    <div class="markdown-body">
      <ReactMarkdown
        components={{
          a: ({ node, ...props }) => (
            <a {...props} target="_blank" rel="noopener noreferrer" />
          ),
          img: ({ node, ...props }) => (
            <img {...props} loading="lazy" alt={props.alt || ''} />
          ),
        }}
      >
        {value}
      </ReactMarkdown>
    </div>
  )
}
