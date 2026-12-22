import { useState } from 'react'

function TaskStatus() {
  const [completed, setCompleted] = useState(false)

  return (
    <div>
      <h2>Learn React State</h2>

      <p>
        Status: {completed ? 'Completed' : 'Pending'}
      </p>

       {completed && (
          <p>Congratulations! You completed this task.</p>
        )}

      <button
        onClick={() => setCompleted(!completed)}
      >
        {completed ? 'Mark as pending' : 'Mark as completed'}
      </button>
    </div>
  )
}

export default TaskStatus