export type ActivityStatus = 'completed' | 'pending' | 'failed'
    
export interface Activity {
  id: number
  title: string
  description: string
  time: string
  icon: string
  status: ActivityStatus
}

export const activities: Activity[] = [
  {
    id: 1,
    title: 'AI conversation',
    description: 'Asked a question about React components',
    time: 'Just now',
    icon: 'AI',
    status: 'completed'
  },
  {
    id: 2,
    title: 'Development',
    description: 'Worked on NM Nexus dashboard',
    time: 'Today',
    icon: 'DEV',
    status: 'pending'
  },
  {
    id: 3,
    title: 'Learning',
    description: 'Continued React.js learning',
    time: 'Yesterday',
    icon: 'LEARN',
    status: 'failed'
  },
  {
    id: 4,
    title: 'AI Provider',
    description: 'Connected a new AI provider',
    time: 'A moment ago',
    icon: 'AI',
    status: 'failed',
  },
]
  