import type { Activity } from '../data/activities'
import ActivityItem from './ActivityItem'

interface RecentActivityProps {
  activities: Activity[]
}

function RecentActivity({ activities }: RecentActivityProps) {
  return (
    <section className="recent-activity">
      <div className="section-header">
        <h2>Recent Activity</h2>
        <span className="activity-count">
          {activities.length} activities
        </span>
      </div>

      {activities.map((activity) => (
        <ActivityItem
          key={activity.id}
          activity={activity}
        />
      ))}
    </section>
  )
}

export default RecentActivity