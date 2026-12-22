
import { memo, useMemo, useCallback, useState } from 'react'

// Child component
interface MemoChildProps {
  onAction: () => void
}

const MemoChild = memo(function MemoChild({
  onAction
}: MemoChildProps) {
  console.log('MemoChild rendered')

  return (
    <div>
      <h2>I am the child component</h2>

      <button onClick={() => {
        console.log('Hello from Child!')
        onAction()
      }}>
        Run Child Action
      </button>
    </div>
  )
})

// Parent component
function MemoDemo() {
  const [count, setCount] = useState(0)

  // useMemo: caches a calculated value
  const completedTasks = useMemo(() => {
    console.log('Calculating completed tasks...')

    const tasks = [
      { id: 1, title: 'Learn React', completed: true },
      { id: 2, title: 'Build NM Nexus UI', completed: false },
      { id: 3, title: 'Study TypeScript', completed: true },
      { id: 4, title: 'Learn Node.js', completed: false }
    ]

    return tasks.filter(task => task.completed).length
  }, [])

  // useCallback: caches a function reference
  const sayHello = useCallback(() => {
    console.log('Hello from Parent!')
  }, [])

  return (
    <div>
      <h1>React Performance Demo</h1>

      <p>Count: {count}</p>

      <button onClick={() => setCount(count + 1)}>
        Increase Count
      </button>

      <button onClick={sayHello}>
        Say Hello
      </button>

      <p>Completed tasks: {completedTasks}</p>

      <MemoChild onAction={sayHello} />
    </div>
  )
}

export default MemoDemo
