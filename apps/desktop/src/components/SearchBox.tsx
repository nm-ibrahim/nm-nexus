import { useState, useEffect } from 'react'

function SearchBox() {
  const [search, setSearch] = useState('')

  useEffect(() => {
    console.log('Effect started:', search)

    return () => {
      console.log('Cleaning up previous effect:', search)
    }
  }, [search])
  return (
    <div>
      <input
        type="text"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search your workspace..."
      />

      <p>You searched for: {search}</p>
    </div>
  )
}

export default SearchBox