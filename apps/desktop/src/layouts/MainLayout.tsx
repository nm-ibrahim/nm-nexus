import { Outlet, NavLink } from "react-router-dom";

function MainLayout() {
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">N</div>

          <div>
            <h2>NM NEXUS</h2>
            <span>Intelligent workspace</span>
          </div>
        </div>

        <nav className="navigation">
          <p className="nav-heading">WORKSPACE</p>

          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            Dashboard
          </NavLink>

          <NavLink
            to="/assistant"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            AI Assistant
          </NavLink>

          <NavLink
            to="/learning"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            Learning
          </NavLink>

          <NavLink
            to="/development"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            Development
          </NavLink>

          <NavLink
            to="/projects"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            Projects
          </NavLink>

          <NavLink
            to="/providers"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            AI Providers
          </NavLink>

          <NavLink
            to="/memory"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            Memory
          </NavLink>

          <p className="nav-heading">DEVICE</p>

          <NavLink
            to="/system-monitor"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            System Monitor
          </NavLink>

          <p className="nav-heading">PREFERENCES</p>

          <NavLink
            to="/settings"
            className={({ isActive }) =>
              isActive ? "nav-item active" : "nav-item"
            }
          >
            Settings
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <span className="status-dot" />
          All systems ready
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

export default MainLayout;
