import { useState, type ReactNode } from 'react'
import { UserContext, type User } from './userContext'

interface UserProviderProps {
  children: ReactNode
}

export function UserProvider({ children }: UserProviderProps) {
  const [user, setUser] = useState<User | null>({
    id: 1,
    name: 'Ibrahim',
    email: 'ibrahim@example.com'
  })

  return (
    <UserContext.Provider value={{ user, setUser }}>
      {children}
    </UserContext.Provider>
  )
}
