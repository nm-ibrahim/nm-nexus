import type { ReactNode } from 'react'

function CrashDemo(): ReactNode {
  throw new Error('Testing NM Nexus Error Boundary')
}

export default CrashDemo