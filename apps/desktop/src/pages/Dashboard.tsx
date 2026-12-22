import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import RecentActivity from "../components/RecentActivity";
import { activities } from "../data/activities";
import { nativeService } from "../services/nativeService";
import SystemHealthOverview from "../components/SystemHealthOverview";

function Dashboard() {
  const navigate = useNavigate();

  const [systemInfo, setSystemInfo] = useState("Checking native backend...");
  const [systemError, setSystemError] = useState("");

  useEffect(() => {
    nativeService
      .getSystemInfo()
      .then(setSystemInfo)
      .catch((error: unknown) => {
        setSystemError(
          error instanceof Error
            ? error.message
            : "Unable to contact Rust backend.",
        );
      });
  }, []);

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div>
          <p className="welcome-label">YOUR WORKSPACE</p>
          <h1>Welcome to NM Nexus.</h1>
          <p>What would you like to work on today?</p>
        </div>

        <div className="user-avatar">N</div>
      </header>

      <section className="welcome-card">
        <div>
          <span className="card-label">NM NEXUS AI</span>
          <h2>Your ideas. Your projects. One workspace.</h2>
          <p>
            Your intelligent assistant is ready to help you learn, create and
            build.
          </p>
          <button type="button" onClick={() => navigate("/assistant")}>
            Start a conversation
          </button>
        </div>
      </section>

      <section className="quick-access">
        <h2>Quick access</h2>

        <div className="quick-grid">
          <button
            type="button"
            className="quick-card"
            onClick={() => navigate("/assistant")}
          >
            <span>01</span>
            <h3>AI Assistant</h3>
            <p>Ask questions and explore ideas.</p>
          </button>

          <button
            type="button"
            className="quick-card"
            onClick={() => navigate("/learning")}
          >
            <span>02</span>
            <h3>Learning</h3>
            <p>Continue your learning journey.</p>
          </button>

          <button
            type="button"
            className="quick-card"
            onClick={() => navigate("/development")}
          >
            <span>03</span>
            <h3>Development</h3>
            <p>Build and manage your projects.</p>
          </button>

          <button
            type="button"
            className="quick-card"
            onClick={() => navigate("/providers")}
          >
            <span>04</span>
            <h3>AI Providers</h3>
            <p>Manage your connected AI models.</p>
          </button>
        </div>
      </section>

      <SystemHealthOverview />

      <section className="system-overview">
        <div className="section-heading">
          <h2>System Overview</h2>
          <span>Core services</span>
        </div>

        <div className="system-grid">
          <article className="system-card">
            <span className="system-indicator"></span>
            <div>
              <h3>Desktop Application</h3>
              <p>Development environment active</p>
            </div>
          </article>

          <article className="system-card">
            <span className="system-indicator"></span>
            <div>
              <h3>AI Provider Manager</h3>
              <p>Manage your connected AI models</p>
            </div>
          </article>

          <article className="system-card">
            <span className="system-indicator"></span>
            <div>
              <h3>Local Services</h3>
              <p>Core integration in progress</p>
            </div>
          </article>

          <article className="system-card">
            <span className="system-indicator"></span>
            <div>
              <h3>Native Backend</h3>
              <p>{systemError || systemInfo}</p>
            </div>
          </article>

          <article className="system-card dashboard-monitor-card">
            <span className="system-indicator"></span>
            <div>
              <h3>System Monitor</h3>
              <p>
                Explore detailed CPU performance, memory usage, storage, battery
                health and network activity.
              </p>
              <button
                type="button"
                className="system-monitor-action"
                onClick={() => navigate("/system-monitor")}
              >
                Open System Monitor
              </button>
            </div>
          </article>
        </div>
      </section>

      <RecentActivity activities={activities} />
    </div>
  );
}

export default Dashboard;
