function SystemStatus() {
  return (
    <section className="system-status">
      <div className="section-header">
        <h2>System Status</h2>
        <span className="status-badge">Operational</span>
      </div>

      <div className="system-status-item">
        <span>NM Nexus Core</span>
        <span className="status-indicator">Online</span>
      </div>

      <div className="system-status-item">
        <span>AI Providers</span>
        <span className="status-indicator">Ready</span>
      </div>

      <div className="system-status-item">
        <span>Device Agent</span>
        <span className="status-indicator">Offline</span>
      </div>
    </section>
  )
}

export default SystemStatus