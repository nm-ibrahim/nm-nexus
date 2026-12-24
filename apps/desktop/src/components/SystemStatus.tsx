
function SystemStatus() {
  const services = [
    {
      name: "NM Nexus Core",
      description: "Application engine",
      status: "Online",
      active: true,
    },
    {
      name: "AI Providers",
      description: "AI connectivity",
      status: "Ready",
      active: true,
    },
    {
      name: "Device Agent",
      description: "Device integration",
      status: "Offline",
      active: false,
    },
  ];

  return (
    <section className="system-status">
      <div className="section-header">
        <div>
          <h2>System Monitor</h2>
          <p className="system-status-subtitle">
            Overview of your application services
          </p>
        </div>

        <span className="status-badge">Operational</span>
      </div>

      <div className="system-status-grid">
        {services.map((service) => (
          <article
            className="system-service-card"
            key={service.name}
          >
            <div className="system-service-info">
              <span
                className={`system-service-dot ${
                  service.active ? "online" : "offline"
                }`}
              />

              <div>
                <h3>{service.name}</h3>
                <p>{service.description}</p>
              </div>
            </div>

            <span
              className={`system-service-status ${
                service.active ? "online" : "offline"
              }`}
            >
              {service.status}
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}

export default SystemStatus;
