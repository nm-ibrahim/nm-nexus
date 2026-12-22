import { httpClient } from '../services/api/httpClient'

interface User {
  id: number
  name: string
  email: string
}

interface Post {
  id: number
  title: string
  body: string
  userId: number
}

export async function testAPI() {
  const data = await httpClient<User[]>(
    'https://jsonplaceholder.typicode.com/users'
  )

  return data
}

export async function createPost() {
  const message = {
    title: 'Hello NM Nexus',
    body: 'This is my first POST request.',
    userId: 1
  }

  const data = await httpClient<Post>(
    'https://jsonplaceholder.typicode.com/posts',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(message)
    }
  )

  return data
}