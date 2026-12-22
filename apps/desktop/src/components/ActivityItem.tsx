import type { Activity } from '../data/activities'

interface ActivityItemProps {
  activity: Activity
}

function ActivityItem({ activity }: ActivityItemProps) {
  return (
    <div className="activity-item">
      <div className="activity-icon">
        {activity.icon}
      </div>

      <div className="activity-details">
        <h3>{activity.title}</h3>
        <p>{activity.description}</p>
      </div>

      <span className={`activity-status ${activity.status}`}>
        {activity.status}
      </span>

      <span className="activity-time">
        {activity.time}
      </span>
    </div>
  )
}

export default ActivityItem