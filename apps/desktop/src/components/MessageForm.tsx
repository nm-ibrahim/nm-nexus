import { useState } from 'react'

function MessageForm() {
  const [message, setMessage] = useState('')

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    console.log('Message submitted:', message)

    setMessage('')

  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="text"
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        placeholder="Enter a message..."
      />

      <button type="submit">
        Send
      </button>
    </form>
  )
}

export default MessageForm