
import { useUser } from '../hooks/useUser'

function UserProfile() {
  const { user, setUser } = useUser()

  if (!user) {
    return <p>No user is signed in.</p>
  }

  return (
    <div>
      <h2>User Profile</h2>
      <p>Name: {user.name}</p>
      <p>Email: {user.email}</p>

      <button
        onClick={() =>
          setUser({
            id: 1,
            name: 'NM Nexus User',
            email: 'user@nmnexus.com'
          })
        }
      >
        Update User
      </button>
    </div>
  )
}

export default UserProfile
