import { useNavigate } from 'react-router-dom'

function Assistant() {
  const navigate = useNavigate()
  return (
    <div>
      <h1>AI Assistant</h1>
      <p>Welcome to NM Nexus AI Assistant.</p>
      <p>Your intelligent workspace companion is ready.</p>

      <button onClick={() => navigate('/')}>
        Go to Dashboard
      </button>

      <button onClick={() => navigate('/unknown-page')}>
        Test Unknown Route
      </button>
    </div>
  )
}

export default Assistant