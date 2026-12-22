import { useState } from 'react'
import { getAIResponse } from '../utils/aiSimulator'

function AIResponseDemo() {
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleAskAI() {
    setLoading(true)
    setAnswer('')

    try {
      const result = await getAIResponse()
      setAnswer(result)
    } catch (error) {
       setAnswer('Sorry, something went wrong.')
       console.error('AI error:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h2>NM Nexus AI Simulator</h2>

      <button onClick={handleAskAI} disabled={loading}>
        {loading ? 'Thinking...' : 'Ask AI'}
      </button>

      {answer && <p>{answer}</p>}
    </div>
  )
}

export default AIResponseDemo