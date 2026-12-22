import { useState } from 'react'
import { testAPI, createPost } from '../utils/apiTest'

interface User {
  id: number
  name: string
  email: string
}

function APITest() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleLoadUsers() {
    setLoading(true)
    setError('')

    try {
      const data = await testAPI()
      setUsers(data)
    } catch (error) {
      setError('Failed to load users.')
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  async function handleCreatePost() {
    try {
      const result = await createPost()
      console.log('Created post:', result)
    } catch (error) {
      console.error('POST error:', error)
    }
  }

  return (
    <div>
      <h2>API Connection Test</h2>

      <button onClick={handleCreatePost}>
        Create Post
      </button>

      <button onClick={handleLoadUsers} disabled={loading}>
        {loading ? 'Loading...' : 'Load Users'}
      </button>

      {error && <p>{error}</p>}

      {users.map((user) => (
        <div key={user.id}>
          <h3>{user.name}</h3>
          <p>{user.email}</p>
        </div>
      ))}
    </div>
  )
}

export default APITest