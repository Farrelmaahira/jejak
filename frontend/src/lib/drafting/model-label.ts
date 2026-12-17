/* "groq:openai/gpt-oss-120b" -> "gpt-oss-120b (Groq)": the model's own name, then its provider */
export function modelLabel(id: string) {
  const [provider, ...rest] = id.split(':')
  const name = rest.join(':').split('/').pop() || id
  return `${name} (${provider.charAt(0).toUpperCase()}${provider.slice(1)})`
}
